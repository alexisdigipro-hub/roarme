import UIKit
import SwiftUI
import UniformTypeIdentifiers

// Share to RoarTransfer (Alex, 7 Dec, from the sample "The RoarTransfer app"): in Photos, Files or any app, Share >
// RoarTransfer. The files are copied as they are into the shared folder of the app group (Inbox/<id>/), then the app
// opens on Send with them already picked; if iOS keeps the app from opening, they wait there and Send has them the next
// time RoarTransfer opens. Nothing is sent from here: the sending, in the background, is the app's.
let appGroup = "group.com.themadlions.roartransfer"

final class ShareViewController: UIViewController {
    private let model = ShareModel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        let host = UIHostingController(rootView: ShareCard(model: model, open: { [weak self] in self?.openApp() }, done: { [weak self] in self?.finish() }))
        host.view.backgroundColor = .clear
        addChild(host)
        host.view.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(host.view)
        NSLayoutConstraint.activate([host.view.leadingAnchor.constraint(equalTo: view.leadingAnchor), host.view.trailingAnchor.constraint(equalTo: view.trailingAnchor), host.view.topAnchor.constraint(equalTo: view.topAnchor), host.view.bottomAnchor.constraint(equalTo: view.bottomAnchor)])
        host.didMove(toParent: self)
        Task { await collect() }
    }

    private func collect() async {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        let providers = items.flatMap { $0.attachments ?? [] }
        guard let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup) else {
            await MainActor.run { model.state = .failed("RoarTransfer could not open its folder.") }
            return
        }
        let dir = base.appendingPathComponent("Inbox", isDirectory: true).appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var n = 0
        for (i, p) in providers.enumerated() {
            await MainActor.run { model.state = .copying(i, providers.count) }
            if (try? await copy(p, into: dir, index: i)) != nil { n += 1 }
        }
        await MainActor.run {
            if n == 0 { model.state = .failed("Nothing here could be added.") }
            else { model.state = .ready(n); openApp() }
        }
    }

    // the item's own kind first, so a .mov stays a .mov and a HEIC stays a HEIC
    private func copy(_ p: NSItemProvider, into dir: URL, index: Int) async throws {
        let kinds = p.registeredTypeIdentifiers.compactMap { UTType($0) }
        let kind = kinds.first(where: { $0.conforms(to: .movie) }) ?? kinds.first(where: { $0.conforms(to: .image) && $0 != .image }) ?? kinds.first(where: { $0.conforms(to: .data) }) ?? kinds.first ?? .data
        try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, Error>) in
            p.loadFileRepresentation(forTypeIdentifier: kind.identifier) { url, err in
                guard let url else { c.resume(throwing: err ?? CocoaError(.fileReadUnknown)); return }
                var name = url.lastPathComponent
                if FileManager.default.fileExists(atPath: dir.appendingPathComponent(name).path) { name = "\(index)-" + name }
                do { try FileManager.default.copyItem(at: url, to: dir.appendingPathComponent(name)); c.resume() } catch { c.resume(throwing: error) }
            }
        }
    }

    // a share extension may not open its app directly; the way that still works is to call the application object found
    // up the responder chain, by name (its open API is closed to extensions at compile time)
    private func openApp() {
        guard let u = URL(string: "roartransfer://share"), let cls = NSClassFromString("UIApplication") else { return }
        let sel = NSSelectorFromString("openURL:options:completionHandler:")
        var r: UIResponder? = self
        while let x = r {
            if x.isKind(of: cls), x.responds(to: sel) {
                typealias Open = @convention(c) (AnyObject, Selector, NSURL, NSDictionary, AnyObject?) -> Void
                let f = unsafeBitCast(x.method(for: sel), to: Open.self)
                f(x, sel, u as NSURL, NSDictionary(), nil)
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { [weak self] in self?.finish() }
                return
            }
            r = x.next
        }
    }

    private func finish() { extensionContext?.completeRequest(returningItems: nil) }
}

final class ShareModel: ObservableObject {
    enum State: Equatable { case starting, copying(Int, Int), ready(Int), failed(String) }
    @Published var state: State = .starting
}

struct ShareCard: View {
    @ObservedObject var model: ShareModel
    var open: () -> Void
    var done: () -> Void

    var body: some View {
        VStack {
            Spacer()
            VStack(spacing: 14) {
                HStack(spacing: 0) {
                    Text("ROAR").font(.system(size: 20, weight: .light))
                    Text("TRANSFER").font(.system(size: 20, weight: .bold))
                }
                .foregroundStyle(.white)
                switch model.state {
                case .starting, .copying:
                    ProgressView().tint(.white)
                    Text(line).font(.system(size: 15)).foregroundStyle(.white.opacity(0.7))
                case .ready(let n):
                    Image(systemName: "checkmark.circle.fill").font(.system(size: 34)).foregroundStyle(Color(red: 1, green: 0.42, blue: 0.37))
                    Text("\(n) \(n == 1 ? "file is" : "files are") waiting in Send.").font(.system(size: 16, weight: .semibold)).foregroundStyle(.white)
                    Button(action: open) { Text("Open RoarTransfer").font(.system(size: 16, weight: .semibold)).frame(maxWidth: .infinity, minHeight: 50) }
                        .foregroundStyle(.white)
                        .background(Capsule().fill(LinearGradient(colors: [Color(red: 1, green: 0.23, blue: 0.18), Color(red: 0.54, green: 0, blue: 0)], startPoint: .topLeading, endPoint: .bottomTrailing)))
                    Button(action: done) { Text("Done").font(.system(size: 15, weight: .medium)).frame(maxWidth: .infinity, minHeight: 44) }
                        .foregroundStyle(.white)
                        .background(Capsule().fill(Color.white.opacity(0.1)))
                case .failed(let m):
                    Text(m).font(.system(size: 15)).foregroundStyle(.white.opacity(0.8)).multilineTextAlignment(.center)
                    Button(action: done) { Text("Close").font(.system(size: 15, weight: .medium)).frame(maxWidth: .infinity, minHeight: 44) }
                        .foregroundStyle(.white)
                        .background(Capsule().fill(Color.white.opacity(0.1)))
                }
            }
            .padding(22)
            .frame(maxWidth: 420)
            .background(RoundedRectangle(cornerRadius: 30, style: .continuous).fill(Color(red: 0.11, green: 0.12, blue: 0.14).opacity(0.97)))
            .overlay(RoundedRectangle(cornerRadius: 30, style: .continuous).stroke(Color.white.opacity(0.14)))
            .padding(14)
        }
        .preferredColorScheme(.dark)
    }

    private var line: String {
        if case .copying(let i, let n) = model.state { return "Adding \(i + 1) of \(n)…" }
        return "Adding…"
    }
}
