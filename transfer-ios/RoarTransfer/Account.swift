import SwiftUI
import UIKit
import UserNotifications

// Account (Alex, 7 Dec, from the sample "The RoarTransfer app"): who is signed in and their plan, one switch for the
// notifications, Privacy and Terms, Sign out and Delete account. Nothing else: the many settings stay on the website.
struct AccountView: View {
    @EnvironmentObject var session: Session
    @EnvironmentObject var pro: ProStore
    @EnvironmentObject var router: Router
    @AppStorage(Notify.key) private var notify = true
    @State private var askDelete = false
    @State private var deleting = false
    @State private var deleteErr = ""

    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                if !session.signedIn { AuthCard() }
                else {
                    Card {
                        VStack(spacing: 16) {
                            LightBoldTitle(light: "", bold: t("Account") + ".")
                            HStack(spacing: 12) {
                                Text(String((session.email.first ?? "R")).uppercased())
                                    .font(.system(size: 22, weight: .semibold)).foregroundStyle(.white)
                                    .frame(width: 54, height: 54)
                                    .background(Circle().fill(LinearGradient(colors: [Theme.redHi, Color(red: 0.54, green: 0, blue: 0)], startPoint: .topLeading, endPoint: .bottomTrailing)))
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(session.email).font(.system(size: 16, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.7)
                                    Text(pro.isPro ? "Pro" : t("Free")).font(.system(size: 14)).foregroundStyle(Theme.muted)
                                }
                                Spacer(minLength: 0)
                                if pro.isPro { ProBadge() }
                            }
                        }
                    }
                    Card {
                        VStack(spacing: 0) {
                            SwitchRow(title: t("Notifications"), sub: t("When an upload is done and its link is ready."), on: $notify)
                                .onChange(of: notify) { v in if v { Notify.ask() } }
                        }
                    }
                    HStack(spacing: 8) {
                        Button { router.page = "privacy" } label: { Text(t("Privacy Policy")).frame(maxWidth: .infinity) }.buttonStyle(PillStyle())
                        Button { router.page = "terms" } label: { Text(t("Terms of Service")).frame(maxWidth: .infinity) }.buttonStyle(PillStyle())
                    }
                    Button { session.signOut(); Task { await pro.load() } } label: { Label(t("Sign out"), systemImage: "rectangle.portrait.and.arrow.right").frame(maxWidth: .infinity) }
                        .buttonStyle(PillStyle())
                    Button { askDelete = true } label: { Label(deleting ? t("Deleting…") : t("Delete account"), systemImage: "trash").frame(maxWidth: .infinity) }
                        .buttonStyle(PillStyle(danger: true)).disabled(deleting)
                    if !deleteErr.isEmpty { Text(deleteErr).font(.system(size: 13)).foregroundStyle(Theme.redHi) }
                }
            }
            .padding(.horizontal, 16).padding(.top, 4).padding(.bottom, SiteFooter.room)
        }
        .scrollDismissesKeyboard(.interactively)
        .refreshable { await pro.load() }
        .alert(t("Delete your account?"), isPresented: $askDelete) {
            Button(t("Delete account"), role: .destructive) {
                deleting = true; deleteErr = ""
                Task {
                    do { try await session.deleteAccount(); await pro.load() } catch { deleteErr = t(error.localizedDescription) }
                    deleting = false
                }
            }
            Button(t("Cancel"), role: .cancel) {}
        } message: {
            Text(t("This deletes your account at once: your transfers and their links, your brand and your Receive files page. It is the same account as RoarMe and the other apps of The Mad Lions Lab, so it is deleted there too. This cannot be undone."))
        }
    }
}

// A notification on the phone when a send is done (the switch in Account; on to start, asked the first time a send ends)
enum Notify {
    static let key = "rt-notify"
    static var on: Bool { UserDefaults.standard.object(forKey: key) as? Bool ?? true }
    static func ask() { UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in } }
    @MainActor static func done(_ link: String?, mailed: Int) {
        guard on, UIApplication.shared.applicationState != .active else { return }
        let c = UNMutableNotificationContent()
        c.title = "RoarTransfer"
        c.body = link == nil ? t("Your files did not go up. Open RoarTransfer to try again.") : mailed > 0 ? t("Sent. Your files are on their way.") : t("Your files are up. The link is ready.")
        c.sound = .default
        if let link { c.userInfo = ["link": link] }
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "rt-sent-\(Date().timeIntervalSince1970)", content: c, trigger: nil))
    }
}
