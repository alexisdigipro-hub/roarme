import Foundation
import SwiftUI

// What the website knows about the account beyond signing in: Pro (roartransfer-r2 'pro' and roartransfer-pro 'me'),
// the Receive-files page and what came through it, the brand, and the email choices (roar_transfer_mail_prefs).
struct Received: Codable, Identifiable, Hashable {
    var sender_name: String?
    var sender_email: String?
    var files: Double?
    var bytes: Double?
    var created_at: String?
    var message: String?
    var bundle: String?
    var id: String { (bundle ?? "") + (created_at ?? "") }
}
// Pro's one space (roartransfer-r2): how much is left of it, in bytes, and the days a link may stay for this account
struct ProSpace: Codable { var left: Double?; var limit: Double?; var days: [Int]?; var most: Int? }
struct ProInfo: Codable { var pro: Bool?; var slug: String?; var name: String?; var received: [Received]?; var space: ProSpace? }
// the brand's look (MyBrand, as the website's brand_style): the colour, how solid the glass is, the titles' face, and
// whether one's own RoarTransfer wears it too ("self" on the server). Read leniently: a field of an odd kind is let go.
struct BrandStyle: Codable, Equatable {
    var accent: String?
    var glass: Double?
    var font: String?
    var own: Bool?
    enum CodingKeys: String, CodingKey { case accent, glass, font, own = "self" }
    init(accent: String? = nil, glass: Double? = nil, font: String? = nil, own: Bool? = nil) {
        self.accent = accent; self.glass = glass; self.font = font; self.own = own
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        accent = try? c.decodeIfPresent(String.self, forKey: .accent)
        glass = try? c.decodeIfPresent(Double.self, forKey: .glass)
        font = try? c.decodeIfPresent(String.self, forKey: .font)
        own = try? c.decodeIfPresent(Bool.self, forKey: .own)
    }
}
struct Brand: Codable, Equatable {
    var name: String?
    var logo: String?
    var bgs: [String]?
    var style: BrandStyle?
    enum CodingKeys: String, CodingKey { case name, logo, bgs, style }
    init(name: String? = nil, logo: String? = nil, bgs: [String]? = nil, style: BrandStyle? = nil) {
        self.name = name; self.logo = logo; self.bgs = bgs; self.style = style
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        name = try? c.decodeIfPresent(String.self, forKey: .name)
        logo = try? c.decodeIfPresent(String.self, forKey: .logo)
        bgs = try? c.decodeIfPresent([String].self, forKey: .bgs)
        style = try? c.decodeIfPresent(BrandStyle.self, forKey: .style)
    }
}
struct ProMe: Codable { var admin: Bool?; var until: String?; var brand: Brand? }
struct LinkEvent: Codable, Hashable { var kind: String?; var at: String?; var country: String?; var device: String? }
struct LinkDetails: Codable {
    var expires: String?
    var max: String?
    var bundle: String?
    var locked: Bool?
    var payLock: Bool?
    var events: [LinkEvent]?
}
struct EditReply: Codable { var until: String?; var locked: Bool?; var payLock: Bool? }
struct MailPrefs: Codable { var downloads: Bool?; var received: Bool? }

@MainActor
final class ProStore: ObservableObject {
    static let shared = ProStore()
    @Published var info: ProInfo?
    @Published var me: ProMe?
    @Published var mails = MailPrefs(downloads: true, received: true)
    // Pro as last known, also before the server has answered or while it cannot (kept per account)
    @Published private var known = false
    private var whose: String?
    var isPro: Bool { Session.shared.signedIn && (info?.pro ?? known) }

    // one transfer: up to 200 GB, or what is left of the space (the server has the last word)
    static let most = 200e9
    var sendMax: Double { min(info?.space?.left ?? ProStore.most, ProStore.most) }
    var sendMaxText: String {
        let g = max(0, sendMax) / 1e9
        return (g >= 10 || g == g.rounded() ? String(Int(g)) : String(format: "%.1f", g)) + " GB"
    }
    // 1, 3, 7 days or the days left of what they paid for; a yearly one has 30 days and 3 months too
    var sendDays: [Int] { info?.space?.days.flatMap { $0.isEmpty ? nil : $0 } ?? [1, 3, 7] }

    func load() async {
        guard Session.shared.signedIn, let u = Session.shared.userId else { info = nil; me = nil; known = false; whose = nil; return }
        let key = "rt-pro-" + u
        if whose != u { info = nil; me = nil; whose = u; known = UserDefaults.standard.bool(forKey: key) }
        // an error on the way leaves what was known as it is
        if let i = try? await API.bridge(["action": "pro"], as: ProInfo.self), whose == u {
            info = i; known = i.pro ?? false
            UserDefaults.standard.set(known, forKey: key)
        }
        if let m = try? await API.pro(["action": "me"], as: ProMe.self), whose == u { me = m }
        if let m = try? await API.mailPrefs() { mails = m }
    }

    func setMail(downloads: Bool? = nil, received: Bool? = nil) {
        var m = mails
        if let downloads { m.downloads = downloads }
        if let received { m.received = received }
        let old = mails
        mails = m
        Task { do { try await API.saveMailPrefs(m) } catch { mails = old } }
    }

    var planText: String {
        guard isPro else { return "Free" }
        if me?.admin == true { return t("Pro, lifetime") }
        if let u = me?.until, let d = Dates.parse(u) { return t("Pro until") + " " + DateFormatter.localizedString(from: d, dateStyle: .medium, timeStyle: .none) }
        return t("Pro, lifetime")
    }
}

extension API {
    static func pro<T: Decodable>(_ body: [String: Any], as: T.Type) async throws -> T {
        let token = try await Session.shared.tokenOrGuest()
        let (d, r) = try await URLSession.shared.data(for: request(Config.base.appendingPathComponent("functions/v1/roartransfer-pro"), method: "POST", body: body, auth: token ?? ""))
        let code = (r as? HTTPURLResponse)?.statusCode ?? 0
        if !(200..<300).contains(code) {
            let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:]
            throw APIError(message: (j["error"] as? String) ?? "Error \(code)")
        }
        return try JSONDecoder().decode(T.self, from: d)
    }

    static func mailPrefs() async throws -> MailPrefs? {
        guard let token = await Session.shared.freshToken() else { return nil }
        var c = URLComponents(url: Config.base.appendingPathComponent("rest/v1/roar_transfer_mail_prefs"), resolvingAgainstBaseURL: false)!
        c.queryItems = [URLQueryItem(name: "select", value: "downloads,received")]
        let (d, _) = try await URLSession.shared.data(for: request(c.url!, auth: token))
        return (try? JSONDecoder().decode([MailPrefs].self, from: d))?.first ?? MailPrefs(downloads: true, received: true)
    }

    static func saveMailPrefs(_ m: MailPrefs) async throws {
        guard let token = await Session.shared.freshToken(), let uid = await Session.shared.userId else { return }
        var r = request(Config.base.appendingPathComponent("rest/v1/roar_transfer_mail_prefs"), method: "POST",
                        body: ["user_id": uid, "downloads": m.downloads ?? true, "received": m.received ?? true], auth: token)
        r.setValue("resolution=merge-duplicates,return=minimal", forHTTPHeaderField: "Prefer")
        let (_, resp) = try await URLSession.shared.data(for: r)
        guard (200..<300).contains((resp as? HTTPURLResponse)?.statusCode ?? 0) else { throw APIError(message: "Could not save.") }
    }

    // RoarTransfer's own sign-up and password emails (roartransfer-auth, the same as the website)
    static func auth(_ body: [String: Any]) async throws -> [String: Any] {
        let (d, _) = try await URLSession.shared.data(for: request(Config.base.appendingPathComponent("functions/v1/roartransfer-auth"), method: "POST", body: body))
        return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:]
    }

    // a picture for the brand, into roartransfer-brand/<id>/, its public address back
    static func uploadBrandPicture(_ data: Data, type: String) async throws -> String {
        guard let token = await Session.shared.freshToken(), let uid = await Session.shared.userId else { throw APIError(message: "Sign in first.") }
        let ext = type == "image/png" ? "png" : type == "image/webp" ? "webp" : type == "image/gif" ? "gif" : "jpg"
        let path = "\(uid)/\(Int(Date().timeIntervalSince1970 * 1000))-\(UUID().uuidString.prefix(6).lowercased()).\(ext)"
        var r = URLRequest(url: Config.base.appendingPathComponent("storage/v1/object/roartransfer-brand/" + path))
        r.httpMethod = "POST"
        r.setValue(Config.key, forHTTPHeaderField: "apikey")
        r.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
        r.setValue(type, forHTTPHeaderField: "Content-Type")
        let (_, resp) = try await URLSession.shared.upload(for: r, from: data)
        guard (200..<300).contains((resp as? HTTPURLResponse)?.statusCode ?? 0) else { throw APIError(message: "Could not upload the picture.") }
        return Config.base.absoluteString + "/storage/v1/object/public/roartransfer-brand/" + path
    }
}
