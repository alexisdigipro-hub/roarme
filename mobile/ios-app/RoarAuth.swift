// Sign in with Apple and Google inside the iPhone app (Alex, 2 Dec: "both everywhere, the app too").
// apple { nonce }: Apple's own sheet (AuthenticationServices); answers the identity token, which the page hands to
// Supabase (signInWithIdToken, the bundle id is one of the Apple provider's Client IDs) with the same raw nonce.
// web { url, scheme }: Google's sign-in in the system's browser sheet (ASWebAuthenticationSession; Google refuses a
// sign-in inside an app's own web view); answers the roarme://auth-callback address that carries the session.
import UIKit
import Capacitor
import AuthenticationServices
import CryptoKit

@objc(RoarAuthPlugin)
public class RoarAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate,
    ASAuthorizationControllerPresentationContextProviding, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "RoarAuthPlugin"
    public let jsName = "RoarAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "apple", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "web", returnType: CAPPluginReturnPromise),
    ]
    private var appleCall: CAPPluginCall?
    private var webSession: ASWebAuthenticationSession?

    private func anchor() -> ASPresentationAnchor {
        if let w = bridge?.viewController?.view.window { return w }
        return UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first }.first ?? ASPresentationAnchor()
    }
    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor { anchor() }
    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { anchor() }

    @objc func apple(_ call: CAPPluginCall) {
        let nonce = call.getString("nonce") ?? ""
        DispatchQueue.main.async {
            self.appleCall = call
            let req = ASAuthorizationAppleIDProvider().createRequest()
            req.requestedScopes = [.fullName, .email]
            if !nonce.isEmpty {
                let hash = SHA256.hash(data: Data(nonce.utf8))
                req.nonce = hash.map { String(format: "%02x", $0) }.joined()
            }
            let c = ASAuthorizationController(authorizationRequests: [req])
            c.delegate = self
            c.presentationContextProvider = self
            c.performRequests()
        }
    }
    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = appleCall else { return }
        appleCall = nil
        guard let cred = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = cred.identityToken, let token = String(data: data, encoding: .utf8) else {
            call.reject("No token from Apple"); return
        }
        call.resolve([
            "token": token,
            "given": cred.fullName?.givenName ?? "",
            "family": cred.fullName?.familyName ?? "",
        ])
    }
    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = appleCall else { return }
        appleCall = nil
        if let e = error as? ASAuthorizationError, e.code == .canceled { call.resolve(["cancelled": true]); return }
        call.reject(error.localizedDescription)
    }

    @objc func web(_ call: CAPPluginCall) {
        guard let s = call.getString("url"), let url = URL(string: s), s.hasPrefix("https://") else {
            call.reject("Bad address"); return
        }
        let scheme = call.getString("scheme") ?? "roarme"
        DispatchQueue.main.async {
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { back, error in
                self.webSession = nil
                if let back = back { call.resolve(["url": back.absoluteString]); return }
                if let e = error as? ASWebAuthenticationSessionError, e.code == .canceledLogin { call.resolve(["cancelled": true]); return }
                call.reject(error?.localizedDescription ?? "Sign-in did not finish")
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self.webSession = session
            if !session.start() { self.webSession = nil; call.reject("Could not open the sign-in") }
        }
    }
}
