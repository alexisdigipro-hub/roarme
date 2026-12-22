import SwiftUI
import UIKit

@main
struct RoarTransferApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @StateObject private var router = Router()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(router)
                .environmentObject(Session.shared)
                .environmentObject(Downloads.shared)
                .environmentObject(Lang.shared)
                .environmentObject(Uploader.shared)
                .environmentObject(ProStore.shared)
                .preferredColorScheme(.dark)
                .tint(Theme.redHi)
                // a RoarTransfer link (roartransfer.com/<token>, or roartransfer://<token>) opens it here
                .onOpenURL { url in if url.scheme == "roartransfer" && url.host == "share" { Shared.take(router) } else { router.open(url.absoluteString) } }
                .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in Shared.take(router) }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { a in if let u = a.webpageURL { router.open(u.absoluteString) } }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UploadEngine.shared.restore()
        Task { @MainActor in Downloads.shared.reattach() }
        #if targetEnvironment(simulator)
        UploadTest.start()
        #endif
        return true
    }
    // iOS woke the app because downloads or uploads ended while it was closed
    func application(_ application: UIApplication, handleEventsForBackgroundURLSession identifier: String, completionHandler: @escaping () -> Void) {
        if identifier == UploadEngine.sessionId {
            UploadEngine.shared.backgroundDone = completionHandler
            UploadEngine.shared.attach()
            return
        }
        Task { @MainActor in
            Downloads.shared.backgroundDone = completionHandler
            _ = Downloads.shared.session
        }
    }
}

// a little more time to finish sending when the app goes to the background
enum UIApplicationBackground {
    @MainActor private static var id: UIBackgroundTaskIdentifier = .invalid
    @MainActor static func begin() {
        guard id == .invalid else { return }
        id = UIApplication.shared.beginBackgroundTask(withName: "send") { Task { @MainActor in end() } }
    }
    @MainActor static func end() {
        guard id != .invalid else { return }
        UIApplication.shared.endBackgroundTask(id); id = .invalid
    }
}

@MainActor
final class Router: ObservableObject {
    // three tabs at the foot (Alex, 7 Dec: "the app only for the phone, few things"): Send · My Files · Account.
    // receive is the page a RoarTransfer link opens, over the tabs; mine / drive / brand / settings are kept for old callers
    enum Tab: Hashable { case send, files, account, receive, mine, drive, brand, settings }
    static weak var shared: Router?
    @Published var tab: Tab = .send
    @Published var page: String?          // privacy, terms: in a window
    @Published var back: Tab = .send      // where the link page goes back to
    init() { Router.shared = self }
    @Published var openToken: String?
    func open(_ text: String) {
        guard let t = API.token(from: text) else { return }
        if tab != .receive { back = tab == .mine || tab == .drive ? .files : (tab == .settings ? .account : tab) }
        tab = .receive
        openToken = t
    }
    func go(_ v: Tab) {
        switch v {
        case .mine, .drive: tab = .files
        case .settings, .brand: tab = .account
        default: tab = v
        }
    }
}

// The app for the phone (Alex, 7 Dec, from the sample "The RoarTransfer app"): the wordmark and PRO on top, the page
// in the middle on one of Alex's stills, and one glass bar at the foot: Send · My Files · Account. A RoarTransfer link
// opens its own page over them, with a way back. Studio, MyBrand and the many settings stay on the website.
struct RootView: View {
    @EnvironmentObject var router: Router
    @EnvironmentObject var lang: Lang
    @EnvironmentObject var pro: ProStore
    @EnvironmentObject var session: Session

    private var shownTab: Router.Tab {
        switch router.tab {
        case .mine, .drive: return .files
        case .settings, .brand: return .account
        default: return router.tab
        }
    }

    var body: some View {
        ZStack {
            Backdrop()
            VStack(spacing: 12) {
                HStack(spacing: 8) {
                    if shownTab == .receive {
                        Button { Glass.tap(.soft); withAnimation(Glass.spring) { router.tab = router.back } } label: { Image(systemName: "chevron.left") }
                            .buttonStyle(RoundStyle(size: 38)).accessibilityLabel(t("Back"))
                    }
                    Wordmark()
                    Spacer(minLength: 4)
                    if pro.isPro { ProBadge().transition(.glassDrop) }
                    if shownTab != .receive {
                        // open a link someone sent (pasted), the one way to the link page besides tapping the link itself
                        Button { Glass.tap(.soft); router.back = shownTab; withAnimation(Glass.spring) { router.tab = .receive } } label: { Image(systemName: "link") }
                            .buttonStyle(RoundStyle(size: 38)).accessibilityLabel(t("Open a link"))
                    }
                }
                .padding(.horizontal, 16)

                ZStack {
                    switch shownTab {
                    case .send: SendView().transition(.glassDrop)
                    case .files:
                        if pro.isPro { DriveView().transition(.glassDrop) } else { MineView().transition(.glassDrop) }
                    case .account: AccountView().transition(.glassDrop)
                    default: ReceiveView().transition(.glassDrop)
                    }
                }
                .frame(maxHeight: .infinity, alignment: .top)
                .animation(Glass.spring, value: shownTab)
                // a clearly sideways slide turns the tab: Send · My Files · Account; on the link page a slide right goes back
                .simultaneousGesture(DragGesture(minimumDistance: 28).onEnded { g in
                    let w = g.translation.width, h = g.translation.height
                    guard Glass.windows == 0, router.page == nil, abs(w) > 70, abs(w) > abs(h) * 2 else { return }
                    if shownTab == .receive {
                        if w > 0 { Glass.tap(.soft); withAnimation(Glass.spring) { router.tab = router.back } }
                        return
                    }
                    let order: [Router.Tab] = [.send, .files, .account]
                    guard let i = order.firstIndex(of: shownTab) else { return }
                    let n = i + (w < 0 ? 1 : -1)
                    guard order.indices.contains(n) else { return }
                    Glass.tap(.soft)
                    withAnimation(Glass.spring) { router.tab = order[n] }
                })
            }
            .padding(.top, 6)

            if shownTab != .receive {
                VStack { Spacer(); FootTabs(tab: Binding(get: { shownTab }, set: { router.tab = $0 })).padding(.horizontal, 16).padding(.bottom, 2) }
                    .ignoresSafeArea(.keyboard)
                    .transition(.opacity)
            }

            if let p = router.page {
                GlassWindow(title: pageTitle(p), close: { router.page = nil }) {
                    WebPage(path: p, lang: lang.code).frame(height: 560)
                }
                .transition(.opacity).zIndex(9)
            }
        }
        .task(id: session.signedIn) { await pro.load() }
        // the App Store's screenshots (transfer-ios.yml, mode screenshots): `-shot <page>` opens that page at start
        .onAppear {
            let a = ProcessInfo.processInfo.arguments
            guard let i = a.firstIndex(of: "-shot"), i + 1 < a.count else { return }
            switch a[i + 1] {
            case "mine", "drive", "files": router.tab = .files
            case "receive": router.tab = .receive
            case "settings", "account": router.tab = .account
            default: router.tab = .send
            }
        }
    }
}

// The glass bar at the foot (Alex, 7 Dec): Send · My Files · Account, a sign over a word, the chosen one on a lens
// that glides to it.
struct FootTabs: View {
    @Binding var tab: Router.Tab
    @Namespace private var ns
    @State private var going = false
    private let items: [(Router.Tab, String, String)] = [(.send, "Send", "arrow.up.circle"), (.files, "My Files", "square.grid.2x2"), (.account, "Account", "person.crop.circle")]

    var body: some View {
        HStack(spacing: 2) {
            ForEach(items, id: \.0) { it in
                let on = tab == it.0
                Button { pick(it.0) } label: {
                    VStack(spacing: 3) {
                        Image(systemName: it.2).font(.system(size: 20, weight: on ? .semibold : .regular))
                        Text(t(it.1)).font(.system(size: 11, weight: on ? .semibold : .medium)).lineLimit(1)
                    }
                    .foregroundStyle(on ? Theme.text : Theme.text.opacity(0.62))
                    .frame(maxWidth: .infinity, minHeight: 52)
                    .background { if on { Lens(going: going).matchedGeometryEffect(id: "foottab", in: ns) } }
                    .contentShape(Capsule())
                }
                .buttonStyle(FootPress())
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(5)
        .background(ZStack { Capsule().fill(.ultraThinMaterial); Capsule().fill(Color(red: 0.07, green: 0.08, blue: 0.09).opacity(0.68)) })
        .overlay(Capsule().stroke(Theme.edge, lineWidth: 1))
        .shadow(color: .black.opacity(0.35), radius: 26, y: 12)
    }

    private func pick(_ v: Router.Tab) {
        guard v != tab else { return }
        Glass.tap(.soft)
        if Glass.calm { tab = v; return }
        withAnimation(Glass.lift) { going = true }
        withAnimation(Glass.spring) { tab = v }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { withAnimation(Glass.land) { going = false } }
    }
}

// What Share > RoarTransfer left in the app group's Inbox (Share/ShareViewController.swift): moved into the app's own
// Outbox, added to Send's picked files, and Send shown.
enum Shared {
    static let group = "group.com.themadlions.roartransfer"
    @MainActor static func take(_ router: Router) {
        guard !Uploader.shared.busy, let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else { return }
        let inbox = base.appendingPathComponent("Inbox", isDirectory: true)
        let fm = FileManager.default
        guard let batches = try? fm.contentsOfDirectory(at: inbox, includingPropertiesForKeys: nil), !batches.isEmpty else { return }
        var got: [Picked] = []
        for b in batches {
            for f in (try? fm.contentsOfDirectory(at: b, includingPropertiesForKeys: nil)) ?? [] {
                guard let dest = try? Picked.place(f.lastPathComponent) else { continue }
                if (try? fm.moveItem(at: f, to: dest)) != nil { Picked.unlock(dest); got.append(Picked.from(dest)) }
            }
            try? fm.removeItem(at: b)
        }
        guard !got.isEmpty else { return }
        Uploader.shared.link = nil
        Uploader.shared.picked += got
        Glass.tap(.soft)
        withAnimation(Glass.spring) { router.tab = .send }
    }
}
