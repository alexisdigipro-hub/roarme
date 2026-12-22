import Foundation
import AuthenticationServices
import CryptoKit
import UIKit

// Sign in with Apple and with Google (22 Dec 2026), as on roartransfer.com: the iPhone's own sign-in sheet opens
// Supabase's page for the one chosen, and the answer comes back to this sheet alone, as a code that is worth nothing
// without the secret made here (PKCE). The way back is roarme://auth-callback, the address the Roar account already
// allows for its apps; the sheet itself catches it, so it never reaches the RoarMe app.
@MainActor
final class WebSignIn: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let shared = WebSignIn()
    private var sheet: ASWebAuthenticationSession?
    private static let back = "roarme://auth-callback"

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        let all = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
        return all.first { $0.isKeyWindow } ?? all.first ?? ASPresentationAnchor()
    }

    private static func b64(_ d: Data) -> String {
        d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }

    // the code and its secret; nil when the person closed the sheet
    func ask(_ provider: String) async throws -> (code: String, verifier: String)? {
        var bytes = [UInt8](repeating: 0, count: 48)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else { throw APIError(message: "Could not sign in. Try again.") }
        let verifier = WebSignIn.b64(Data(bytes))
        let challenge = WebSignIn.b64(Data(SHA256.hash(data: Data(verifier.utf8))))
        var c = URLComponents(url: Config.base.appendingPathComponent("auth/v1/authorize"), resolvingAgainstBaseURL: false)!
        c.queryItems = [
            URLQueryItem(name: "provider", value: provider), URLQueryItem(name: "redirect_to", value: WebSignIn.back),
            URLQueryItem(name: "code_challenge", value: challenge), URLQueryItem(name: "code_challenge_method", value: "s256"),
        ]
        let url = c.url!
        let got: URL? = try await withCheckedThrowingContinuation { cont in
            let s = ASWebAuthenticationSession(url: url, callbackURLScheme: "roarme") { back, error in
                if let back { cont.resume(returning: back) }
                else if let e = error as? ASWebAuthenticationSessionError, e.code == .canceledLogin { cont.resume(returning: nil) }
                else { cont.resume(throwing: APIError(message: "Could not sign in. Try again.")) }
            }
            s.presentationContextProvider = self
            sheet = s
            if !s.start() { sheet = nil }   // the sheet answers through the block above also when it cannot open
        }
        sheet = nil
        guard let got else { return nil }
        let q = URLComponents(url: got, resolvingAgainstBaseURL: false)?.queryItems ?? []
        guard let code = q.first(where: { $0.name == "code" })?.value, !code.isEmpty else {
            throw APIError(message: q.first { $0.name == "error_description" }?.value ?? "Could not sign in. Try again.")
        }
        return (code, verifier)
    }
}
