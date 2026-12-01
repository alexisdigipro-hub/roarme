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
                .onOpenURL { url in router.open(url.absoluteString) }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { a in if let u = a.webpageURL { router.open(u.absoluteString) } }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        Task { @MainActor in Downloads.shared.reattach() }
        return true
    }
    // iOS woke the app because downloads ended while it was closed
    func application(_ application: UIApplication, handleEventsForBackgroundURLSession identifier: String, completionHandler: @escaping () -> Void) {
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
    enum Tab: Hashable { case send, mine, drive, brand, receive, settings }
    static weak var shared: Router?
    @Published var tab: Tab = .send
    @Published var page: String?          // about, pricing, privacy, terms: the footer's pages, in a window
    init() { Router.shared = self }
    @Published var openToken: String?
    func open(_ text: String) {
        guard let t = API.token(from: text) else { return }
        tab = .receive
        openToken = t
    }
}

// Exactly as roartransfer.com on a phone (Alex, 16 Nov: "make the app exactly as the web app"): the wordmark, then PRO
// with the Settings gear in one glass capsule and EN | GR; under them the site's menu Send · My transfers · Receive
// (Receive stands where the site has Admin, which the app does not carry); the page in the glass card on one of Alex's
// stills; and the site's foot under every page. No menu at the foot of the screen any more.
struct RootView: View {
    @EnvironmentObject var router: Router
    @EnvironmentObject var lang: Lang
    @EnvironmentObject var pro: ProStore
    @EnvironmentObject var session: Session

    var body: some View {
        ZStack {
            Backdrop()
            VStack(spacing: 12) {
                HStack(spacing: 8) {
                    Wordmark()
                    Spacer(minLength: 4)
                    HStack(spacing: 6) {
                        if pro.isPro { ProBadge().transition(.glassDrop) }
                        Button { Glass.tap(.soft); withAnimation(Glass.spring) { router.tab = router.tab == .settings ? .send : .settings } } label: {
                            Image(systemName: "gearshape").font(.system(size: 15, weight: .medium))
                                .foregroundStyle(router.tab == .settings ? Theme.text : Theme.text.opacity(0.8))
                                .frame(width: 28, height: 28)
                                .background(Circle().fill(Color.white.opacity(router.tab == .settings ? 0.2 : 0.08)))
                        }
                        .buttonStyle(FootPress())
                        .accessibilityLabel(t("Settings"))
                    }
                    .padding(.horizontal, 5).frame(height: 38)
                    .background(ZStack { Capsule().fill(.ultraThinMaterial); Capsule().fill(Color(red: 0.07, green: 0.08, blue: 0.09).opacity(0.65)) })
                    .overlay(Capsule().stroke(Theme.edge, lineWidth: 1))
                }
                .padding(.horizontal, 16)

                // the site's menu (1 Dec): Send · My transfers · MyDrive · MyBrand (Pro) · Studio (opens the Studio) · Receive
                TopTabs(tab: $router.tab, pro: pro.isPro)
                    .padding(.horizontal, 10)

                ZStack {
                    switch router.tab {
                    case .send: SendView().transition(.glassDrop)
                    case .mine: MineView().transition(.glassDrop)
                    case .drive: DriveView().transition(.glassDrop)
                    case .brand: MyBrandView().transition(.glassDrop)
                    case .receive: ReceiveView().transition(.glassDrop)
                    case .settings: SettingsView().transition(.glassDrop)
                    }
                }
                .frame(maxHeight: .infinity, alignment: .top)
                .animation(Glass.spring, value: router.tab)
                // a slide to the left or right turns the page: Send · My transfers · Receive (Alex, 16 Nov); only a
                // clearly sideways one, so scrolling up and down is left alone, and never with a window open
                .simultaneousGesture(DragGesture(minimumDistance: 28).onEnded { g in
                    let w = g.translation.width, h = g.translation.height
                    guard Glass.windows == 0, router.page == nil, abs(w) > 70, abs(w) > abs(h) * 2 else { return }
                    let order: [Router.Tab] = pro.isPro ? [.send, .mine, .drive, .brand, .receive] : [.send, .mine, .receive]
                    guard let i = order.firstIndex(of: router.tab) else {
                        // Settings: a slide to the right goes back to Send
                        if w > 0 { Glass.tap(.soft); withAnimation(Glass.spring) { router.tab = .send } }
                        return
                    }
                    let n = i + (w < 0 ? 1 : -1)
                    guard order.indices.contains(n) else { return }
                    Glass.tap(.soft)
                    withAnimation(Glass.spring) { router.tab = order[n] }
                })
            }
            .padding(.top, 6)

            // the site's foot, fixed low on the screen; it stays put under the keyboard
            // the site's foot as a floating pane of frosted glass (Alex, 16 Nov: the dark fade was not nice, "glassmorphism"):
            // what scrolls behind it shows blurred through the glass; it stays put under the keyboard
            VStack { Spacer(); SiteFooter().padding(.horizontal, 16).padding(.bottom, 2) }
                .ignoresSafeArea(.keyboard)

            if let p = router.page {
                GlassWindow(title: pageTitle(p), close: { router.page = nil }) {
                    if p == "pricing" { PricingView() } else { WebPage(path: p, lang: lang.code).frame(height: 560) }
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
            case "mine": router.tab = .mine
            case "drive": router.tab = .drive
            case "brand": router.tab = .brand
            case "receive": router.tab = .receive
            case "settings": router.tab = .settings
            case "pricing": router.page = "pricing"
            default: router.tab = .send
            }
        }
    }
}

// The menu under the wordmark, as roartransfer.com's on a phone (.tabs at 560 px: 8 pt each side, 12.5 pt words):
// Send · My transfers · MyDrive · MyBrand (only for a Pro) · Studio, which opens studio.roartransfer.com, · Receive.
// One frosted capsule as wide as its words, centred; when it is wider than the phone it slides sideways.
struct TopTabs: View {
    @Binding var tab: Router.Tab
    var pro: Bool
    @Namespace private var ns
    @State private var going = false

    private var items: [Router.Tab] { pro ? [.send, .mine, .drive, .brand] : [.send, .mine] }
    private func title(_ v: Router.Tab) -> String {
        switch v {
        case .send: return t("Send")
        case .mine: return t("My transfers")
        case .drive: return "MyDrive"
        case .brand: return "MyBrand"
        case .receive: return t("Receive")
        case .settings: return t("Settings")
        }
    }

    var body: some View {
        GeometryReader { g in
            ScrollViewReader { sp in
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 1) {
                        ForEach(items, id: \.self) { v in button(v, title(v)).id(v) }
                        Button {
                            Glass.tap(.soft)
                            if let u = URL(string: "https://studio.roartransfer.com/") { UIApplication.shared.open(u) }
                        } label: {
                            Text(verbatim: "Studio").font(.system(size: 12.5, weight: .semibold))
                                .foregroundStyle(Color(red: 0.77, green: 0.71, blue: 0.99))
                                .padding(.horizontal, 8).frame(height: 34).contentShape(Capsule())
                        }
                        .buttonStyle(FootPress())
                        .accessibilityLabel("Studio Delivery")
                        button(.receive, t("Receive")).id(Router.Tab.receive)
                    }
                    .padding(3)
                    .background(ZStack { Capsule().fill(.ultraThinMaterial); Capsule().fill(Color(red: 0.07, green: 0.08, blue: 0.09).opacity(0.65)) })
                    .overlay(Capsule().stroke(Theme.edge, lineWidth: 1))
                    .frame(minWidth: g.size.width)
                }
                .onChange(of: tab) { v in withAnimation(Glass.spring) { sp.scrollTo(v, anchor: .center) } }
                .onAppear { sp.scrollTo(tab, anchor: .center) }
            }
        }
        .frame(height: 40)
    }

    private func button(_ v: Router.Tab, _ title: String) -> some View {
        let on = tab == v
        return Button { pick(v) } label: {
            Text(title).font(.system(size: 12.5, weight: on ? .semibold : .medium)).lineLimit(1)
                .foregroundStyle(on ? Theme.text : Theme.text.opacity(0.72))
                .padding(.horizontal, 8).frame(height: 34)
                .background { if on { Lens(going: going).matchedGeometryEffect(id: "toptab", in: ns) } }
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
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
