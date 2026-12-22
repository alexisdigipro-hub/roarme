import SwiftUI
import UIKit
import AVKit
import AVFoundation

// MyDrive, as roartransfer.com's on a phone (Alex, 27 to 30 Nov; in the app 1 Dec): Upload, New transfer and New
// folder in one row at the top; the places (My files, Received, Expired, Shared, then Favorites, Studio Delivery and
// one's own folders) in a drawer behind the round button beside the title; the files in rows with a star and ⋯ (a long
// press gives the same menu); a tap previews the file big with round glass buttons under it. Folders are
// roar_transfer_folders / roar_transfer_folder_items (supabase/transfer-folders.sql), read and written with the
// account's own token (owner-only rules); Studio Delivery reads the roarstudio_* tables and the roarstudio function.

// ---- what the drive keeps ----
struct DriveFolder: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var kind: String?
    var share_token: String?
    var created_at: String?
    var isFav: Bool { kind == "fav" }
}
struct DriveItem: Codable { var token: String; var folder: String }

struct StuProject: Codable, Identifiable, Hashable { var id: String; var title: String?; var artist: String?; var owner: String?; var updated_at: String? }
struct StuFolder: Codable, Identifiable, Hashable { var id: String; var project_id: String; var parent_id: String?; var name: String?; var position: Double? }
struct StuTrack: Codable, Identifiable, Hashable { var id: String; var project_id: String; var folder_id: String?; var title: String?; var position: Double? }
struct StuVersion: Codable, Identifiable, Hashable {
    var id: String
    var track_id: String
    var project_id: String?
    var n: Double?
    var label: String?
    var file_name: String?
    var size: Double?
    var mime: String?
    var created_at: String?
}

extension API {
    // PostgREST with the account's own token: what one may read or change is the server's rules
    static func rest(_ path: String, query: [URLQueryItem] = [], method: String = "GET", body: Any? = nil, prefer: String? = nil) async throws -> Data {
        guard let token = await Session.shared.freshToken() else { throw APIError(message: "Sign in first.") }
        var c = URLComponents(url: Config.base.appendingPathComponent("rest/v1/" + path), resolvingAgainstBaseURL: false)!
        if !query.isEmpty { c.queryItems = query }
        var r = request(c.url!, method: method, body: body, auth: token)
        if let prefer { r.setValue(prefer, forHTTPHeaderField: "Prefer") }
        let (d, resp) = try await URLSession.shared.data(for: r)
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(code) else {
            let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:]
            throw APIError(message: (j["message"] as? String) ?? (j["error"] as? String) ?? "Error \(code)")
        }
        return d
    }

    // the Studio's own function (a play or download address, a share link)
    static func studio(_ body: [String: Any]) async throws -> [String: Any] {
        let token = await Session.shared.freshToken()
        let (d, r) = try await URLSession.shared.data(for: request(Config.base.appendingPathComponent("functions/v1/roarstudio"), method: "POST", body: body, auth: token))
        let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:]
        if let e = j["error"] as? String { throw APIError(message: e) }
        let code = (r as? HTTPURLResponse)?.statusCode ?? 0
        if !(200..<300).contains(code) { throw APIError(message: "Error \(code)") }
        return j
    }

    // ---- the Bin, as the website's (30 days; roar_transfer_bin / _restore / _empty_bin / _binned) ----
    private static func count(_ d: Data) -> Int { ((try? JSONSerialization.jsonObject(with: d, options: .fragmentsAllowed)) as? NSNumber)?.intValue ?? 0 }
    static func files(of m: MyTransfer) -> [String] { m.paths.filter { !$0.hasPrefix("bundle:") } }

    // a live transfer goes to the Bin (its link stops); an ended one only leaves the list
    static func bin(_ ms: [MyTransfer]) async throws {
        let live = ms.filter { $0.live }.flatMap { files(of: $0) }, over = ms.filter { !$0.live }.flatMap { files(of: $0) }
        if !live.isEmpty {
            let n = count(try await rest("rpc/roar_transfer_bin", method: "POST", body: ["paths": live]))
            if n == 0 { throw APIError(message: "Could not delete it. Try again.") }
        }
        if !over.isEmpty { _ = try await rest("rpc/roar_transfer_empty_bin", method: "POST", body: ["paths": over]) }
    }
    static func restore(_ paths: [String]) async throws {
        let n = count(try await rest("rpc/roar_transfer_restore", method: "POST", body: ["paths": paths]))
        if n == 0 { throw APIError(message: "Could not restore it. It may be gone from the Bin.") }
    }
    static func binned() async throws -> [Binned] {
        let d = try await rest("rpc/roar_transfer_binned", method: "POST", body: [String: Any]())
        return try JSONDecoder().decode([Binned].self, from: d).sorted { (Dates.parse($0.binned_at) ?? .distantPast) > (Dates.parse($1.binned_at) ?? .distantPast) }
    }
}

struct Binned: Codable, Identifiable, Hashable {
    var path: String
    var binned_at: String?
    var name: String?
    var size: Double?
    var type: String?
    var id: String { path }
    var daysLeft: Int { max(1, 30 - Int(Date().timeIntervalSince(Dates.parse(binned_at) ?? Date()) / 86400)) }
}

// what was deleted in the last 30 days, each with Restore (MyDrive's place "Bin", and My Files without Pro)
struct BinList: View {
    var changed: () -> Void
    @State private var list: [Binned]?
    @State private var err = ""
    @State private var busy = ""

    var body: some View {
        VStack(spacing: 8) {
            if !err.isEmpty { Text(err).font(.system(size: 13)).foregroundStyle(Theme.redHi).multilineTextAlignment(.center) }
            if let l = list {
                if l.isEmpty {
                    Text(t("The Bin is empty.")).font(.system(size: 15)).foregroundStyle(Theme.muted).padding(24)
                } else {
                    Text(t("Deleted files stay here for 30 days, then they go for good.")).font(.system(size: 13)).foregroundStyle(Theme.muted).multilineTextAlignment(.center).padding(.bottom, 4)
                    ForEach(l) { b in row(b) }
                }
            } else if err.isEmpty { ProgressView().tint(Theme.text).padding(30) }
        }
        .frame(maxWidth: .infinity)
        .task { await load() }
    }

    private func row(_ b: Binned) -> some View {
        HStack(spacing: 12) {
            Image(systemName: kindIcon(b.name ?? "", type: b.type)).font(.system(size: 16)).foregroundStyle(Theme.dim)
                .frame(width: 40, height: 40).background(RoundedRectangle(cornerRadius: 11, style: .continuous).fill(Color.white.opacity(0.06)))
            VStack(alignment: .leading, spacing: 2) {
                Text(b.name ?? "file").font(.system(size: 15, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1)
                Text("\(sizeText(Int64(b.size ?? 0))) · \(b.daysLeft) \(b.daysLeft == 1 ? "day" : "days") \(t("left"))").font(.system(size: 12)).foregroundStyle(Theme.dim).lineLimit(1)
            }
            Spacer(minLength: 6)
            Button { restore(b) } label: { Text(busy == b.id ? "…" : t("Restore")).font(.system(size: 13, weight: .semibold)) }.buttonStyle(SmallPill()).disabled(!busy.isEmpty)
        }
        .padding(10)
        .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color.black.opacity(0.22)))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Theme.edge))
    }

    private func load() async {
        do { let l = try await API.binned(); withAnimation(Glass.spring) { list = l }; err = "" } catch { err = t(error.localizedDescription) }
    }
    private func restore(_ b: Binned) {
        busy = b.id; err = ""
        Task {
            do { try await API.restore([b.path]); Glass.tap(.medium); await load(); changed() } catch { err = t(error.localizedDescription) }
            busy = ""
        }
    }
}

@MainActor
final class DriveStore: ObservableObject {
    static let shared = DriveStore()
    @Published var folders: [DriveFolder] = []
    @Published var of: [String: String] = [:]      // a transfer's token -> its folder (not Favorites)
    @Published var fav: Set<String> = []            // tokens in Favorites
    @Published var stuP: [StuProject]?
    @Published var stuF: [StuFolder] = []
    @Published var stuT: [StuTrack] = []
    @Published var stuV: [String: StuVersion] = [:] // a track -> its newest version
    var stuLinks: [String: String] = [:]            // a track -> its share link, made once
    private var favMade = false
    private var stuAt = Date.distantPast
    private var stuBusy = false

    var favFolder: DriveFolder? { folders.first { $0.isFav } }
    var plain: [DriveFolder] { folders.filter { !$0.isFav } }
    func folder(_ id: String) -> DriveFolder? { folders.first { $0.id == id } }
    func folderOf(_ m: MyTransfer) -> String? {
        guard let t = m.token, let f = of[t], plain.contains(where: { $0.id == f }) else { return nil }
        return f
    }
    func isFav(_ m: MyTransfer) -> Bool { m.token.map { fav.contains($0) } ?? false }

    private func sortFolders() {
        folders.sort { a, b in
            if a.isFav != b.isFav { return a.isFav }
            return a.name.localizedCaseInsensitiveCompare(b.name) == .orderedAscending
        }
    }

    func load() async {
        guard Session.shared.signedIn else { folders = []; of = [:]; fav = []; return }
        if !favMade { favMade = true; _ = try? await API.rest("rpc/roar_transfer_folders_init", method: "POST", body: [String: Any]()) }
        do {
            let fd = try await API.rest("roar_transfer_folders", query: [URLQueryItem(name: "select", value: "id,name,created_at,kind,share_token"), URLQueryItem(name: "order", value: "name")])
            let id = try await API.rest("roar_transfer_folder_items", query: [URLQueryItem(name: "select", value: "token,folder")])
            let fs = try JSONDecoder().decode([DriveFolder].self, from: fd)
            let items = (try? JSONDecoder().decode([DriveItem].self, from: id)) ?? []
            folders = fs; sortFolders()
            let fv = favFolder?.id
            var o: [String: String] = [:], f: Set<String> = []
            for x in items { if x.folder == fv { f.insert(x.token) } else { o[x.token] = x.folder } }
            of = o; fav = f
        } catch {}
    }

    func uid() throws -> String {
        guard let u = Session.shared.userId else { throw APIError(message: "Sign in first.") }
        return u
    }

    // into a folder (nil: back to My files); Favorites is left as it is
    func move(_ m: MyTransfer, to id: String?) async throws {
        guard let t = m.token else { return }
        var q = [URLQueryItem(name: "token", value: "eq." + t)]
        if let fv = favFolder?.id { q.append(URLQueryItem(name: "folder", value: "neq." + fv)) }
        _ = try await API.rest("roar_transfer_folder_items", query: q, method: "DELETE")
        if let id { try await put(t, id) }
        if let id { of[t] = id } else { of[t] = nil }
    }

    func put(_ token: String, _ folder: String) async throws {
        let u = try uid()
        _ = try await API.rest("roar_transfer_folder_items", method: "POST", body: ["owner": u, "token": token, "folder": folder], prefer: "resolution=merge-duplicates,return=minimal")
    }

    func toggleFav(_ m: MyTransfer) async throws {
        guard let t = m.token, let f = favFolder?.id else { return }
        let on = !fav.contains(t)
        if on { try await put(t, f) } else {
            _ = try await API.rest("roar_transfer_folder_items", query: [URLQueryItem(name: "token", value: "eq." + t), URLQueryItem(name: "folder", value: "eq." + f)], method: "DELETE")
        }
        if on { fav.insert(t) } else { fav.remove(t) }
    }

    func newFolder(_ name: String) async throws -> DriveFolder {
        let u = try uid()
        let d = try await API.rest("roar_transfer_folders", method: "POST", body: ["owner": u, "name": name], prefer: "return=representation")
        guard let f = try JSONDecoder().decode([DriveFolder].self, from: d).first else { throw APIError(message: "Could not make the folder.") }
        folders.append(f); sortFolders()
        return f
    }

    func rename(_ f: DriveFolder, _ name: String) async throws {
        _ = try await API.rest("roar_transfer_folders", query: [URLQueryItem(name: "id", value: "eq." + f.id)], method: "PATCH", body: ["name": name], prefer: "return=minimal")
        if let i = folders.firstIndex(where: { $0.id == f.id }) { folders[i].name = name; sortFolders() }
    }

    func delete(_ f: DriveFolder) async throws {
        _ = try await API.rest("roar_transfer_folders", query: [URLQueryItem(name: "id", value: "eq." + f.id)], method: "DELETE")
        folders.removeAll { $0.id == f.id }
        of = of.filter { $0.value != f.id }
    }

    // the folder's own link: it always shows what is in the folder now
    func share(_ f: DriveFolder) async throws -> String {
        let d = try await API.rest("rpc/roar_transfer_folder_share", method: "POST", body: ["f": f.id])
        guard let t = (try? JSONSerialization.jsonObject(with: d, options: .fragmentsAllowed)) as? String, !t.isEmpty else { throw APIError(message: "Could not make the link.") }
        if let i = folders.firstIndex(where: { $0.id == f.id }) { folders[i].share_token = t }
        return Config.page + t
    }

    // ---- Studio Delivery ----
    func loadStudio(force: Bool = false) async {
        guard Session.shared.signedIn, !stuBusy else { return }
        if !force, stuP != nil, Date().timeIntervalSince(stuAt) < 60 { return }
        stuBusy = true
        defer { stuBusy = false }
        do {
            let pd = try await API.rest("roarstudio_projects", query: [URLQueryItem(name: "select", value: "id,title,artist,owner,updated_at"), URLQueryItem(name: "order", value: "updated_at.desc")])
            let fd = try await API.rest("roarstudio_folders", query: [URLQueryItem(name: "select", value: "id,project_id,parent_id,name,position"), URLQueryItem(name: "order", value: "position")])
            let td = try await API.rest("roarstudio_tracks", query: [URLQueryItem(name: "select", value: "id,project_id,folder_id,title,position"), URLQueryItem(name: "order", value: "position")])
            let ps = (try? JSONDecoder().decode([StuProject].self, from: pd)) ?? []
            let fs = (try? JSONDecoder().decode([StuFolder].self, from: fd)) ?? []
            let ts = (try? JSONDecoder().decode([StuTrack].self, from: td)) ?? []
            var vs: [String: StuVersion] = [:]
            let ids = ts.map { $0.id }
            var i = 0
            while i < min(ids.count, 1000) {
                let part = ids[i..<min(i + 120, ids.count)]
                i += 120
                let vd = try await API.rest("roarstudio_versions", query: [
                    URLQueryItem(name: "select", value: "id,track_id,project_id,n,label,file_name,size,mime,created_at"),
                    URLQueryItem(name: "track_id", value: "in.(" + part.joined(separator: ",") + ")"),
                    URLQueryItem(name: "order", value: "n.desc"),
                ])
                for v in (try? JSONDecoder().decode([StuVersion].self, from: vd)) ?? [] where vs[v.track_id] == nil { vs[v.track_id] = v }
            }
            stuP = ps; stuF = fs; stuT = ts; stuV = vs; stuAt = Date()
        } catch {
            if stuP == nil { stuP = [] }
        }
    }

    func stuLink(_ v: StuVersion) async throws -> String {
        if let l = stuLinks[v.track_id] { return l }
        let d = try await API.studio(["action": "share-create", "project": v.project_id ?? "", "kind": "review", "track": v.track_id, "comment": true, "download": true])
        guard let tok = d["token"] as? String else { throw APIError(message: "Could not make the link.") }
        let l = "https://studio.roartransfer.com/?s=" + tok
        stuLinks[v.track_id] = l
        return l
    }
}

// ---- Upload in MyDrive: the files go up as they are, each its own link, 30 days for a Pro, no window; a small card
// at the foot shows it (the website's dvUpload). UploadEngine.swift carries them, as Send's ----
@MainActor
final class DriveUploader: ObservableObject {
    static let shared = DriveUploader()
    @Published var n = 0
    @Published var i = 0
    @Published var ok = 0
    @Published var name = ""
    @Published var left = ""
    @Published var done: Int64 = 0
    @Published var total: Int64 = 0
    @Published var running = false
    @Published var ended = false
    @Published var err = ""
    @Published var failed: [Picked] = []     // what did not go, kept for Try again
    var shown: Bool { running || ended }
    var onFinished: (() -> Void)?
    private var folder: String?
    private var days = 30
    private var notify = true

    func start(_ files: [Picked], folder: String?, days: Int, notify: Bool) {
        guard !running, !files.isEmpty, !UploadEngine.shared.active else { return }
        dropFailed(but: files)
        self.folder = folder; self.days = days; self.notify = notify
        begin(files.map { $0.up })
        var j = UpJob(drive: true, owner: Session.shared.userId, files: files.map { $0.up }, days: days)
        j.folder = folder; j.notify = notify
        UploadEngine.shared.start(j)
    }
    private func begin(_ files: [UpFile]) {
        running = true; ended = false; err = ""; left = ""
        n = files.count; i = 0; ok = 0; name = files.first?.name ?? ""
        done = 0; total = files.reduce(0) { $0 + $1.size }
    }

    func stop() { UploadEngine.shared.stop() }
    func again() { start(failed, folder: folder, days: days, notify: notify) }
    func dismiss() { dropFailed(but: []); withAnimation(Glass.spring) { ended = false; err = "" } }
    private func dropFailed(but keep: [Picked]) {
        for f in failed where !keep.contains(where: { $0.url == f.url }) { f.remove() }
        failed = []
    }

    // ---- what the engine tells ----
    func resume(_ j: UpJob) { folder = j.folder; days = j.days; notify = j.notify; begin(j.files) }
    func progress(done d: Int64, total tt: Int64, at: Int, name nm: String, left l: String) {
        done = d; total = tt; i = at
        if name != nm { name = nm }
        if left != l { left = l }
    }
    func finished(files: [UpFile], stopped: Bool) {
        ok = files.filter { $0.token != nil }.count
        for f in files where f.token != nil { f.picked.remove() }
        failed = files.filter { $0.token == nil }.map { $0.picked }
        err = files.first { $0.token == nil && $0.error != nil }.map { $0.name + ": " + t($0.error ?? "") } ?? (stopped ? t("Stopped.") : "")
        running = false; ended = true
        Glass.tap(.medium)
        onFinished?()
        if err.isEmpty {
            Task {
                try? await Task.sleep(nanoseconds: 5_000_000_000)
                if ended && !running && err.isEmpty { withAnimation(Glass.spring) { ended = false } }
            }
        }
    }
}

// the kind of a file and its colour, as the website's KC
enum DriveKind {
    static func of(name: String, type: String?) -> String {
        let t = type ?? "", e = (name as NSString).pathExtension.lowercased()
        if t.hasPrefix("video/") || ["mov", "mp4", "m4v", "hevc"].contains(e) { return "video" }
        if (t.hasPrefix("image/") && !t.contains("svg")) || ["jpg", "jpeg", "png", "heic", "heif", "gif", "webp"].contains(e) { return "image" }
        if t.hasPrefix("audio/") || ["mp3", "wav", "wave", "aif", "aiff", "flac", "m4a", "aac", "ogg", "opus"].contains(e) { return "audio" }
        return "other"
    }
    static func of(_ m: MyTransfer) -> String {
        guard let fs = m.files, !fs.isEmpty else { return of(name: m.name ?? "", type: m.type) }
        var c: [String: Int] = [:]
        for f in fs { c[of(name: f.name ?? "", type: f.type), default: 0] += 1 }
        return c.max { $0.value < $1.value }?.key ?? "other"
    }
    static func color(_ k: String) -> Color {
        switch k {
        case "video": return Color(red: 1, green: 0.353, blue: 0.306)
        case "image": return Color(red: 1, green: 0.702, blue: 0.361)
        case "audio": return Color(red: 0.486, green: 0.769, blue: 1)
        case "folder": return Color(red: 0.961, green: 0.725, blue: 0.259)
        case "studio": return Color(red: 0.655, green: 0.545, blue: 0.98)
        default: return Color(red: 0.627, green: 0.655, blue: 0.702)
        }
    }
    static func icon(_ k: String, many: Bool = false) -> String {
        if many { return "square.on.square" }
        switch k {
        case "video": return "play.rectangle"
        case "image": return "photo"
        case "audio": return "music.note"
        case "folder": return "folder"
        case "studio": return "music.note.list"
        default: return "doc"
        }
    }
}

func driveDate(_ s: String?) -> String {
    guard let d = Dates.parse(s) else { return "" }
    let f = DateFormatter()
    f.dateFormat = Calendar.current.isDate(d, equalTo: Date(), toGranularity: .year) ? "d MMM" : "d MMM yyyy"
    return f.string(from: d)
}

let driveGold = Color(red: 1, green: 0.76, blue: 0.3)

// a small centred glass window with one field (a folder's or a file's name), Cancel and Save
struct AskDialog: View {
    var title: String
    @State var value: String
    var save: (String) -> Void
    var cancel: () -> Void
    @FocusState private var focused: Bool
    @State private var shown = false

    var body: some View {
        ZStack {
            Color.black.opacity(shown ? 0.45 : 0).ignoresSafeArea().onTapGesture { cancel() }
            VStack(spacing: 14) {
                Text(title).font(.system(size: 17, weight: .bold)).foregroundStyle(Theme.text).multilineTextAlignment(.center)
                TextField("", text: $value)
                    .focused($focused)
                    .submitLabel(.done)
                    .onSubmit { done() }
                    .font(.system(size: 16)).foregroundStyle(Theme.text)
                    .padding(.horizontal, 18).frame(height: 48)
                    .background(Capsule().fill(Theme.glass)).overlay(Capsule().stroke(Theme.edge, lineWidth: 1))
                HStack(spacing: 10) {
                    Button { cancel() } label: { Text(t("Cancel")).frame(maxWidth: .infinity) }.buttonStyle(PillStyle())
                    Button { done() } label: { Text(t("Save")).frame(maxWidth: .infinity) }.buttonStyle(PillStyle(main: true))
                        .disabled(value.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
            .padding(20)
            .frame(maxWidth: 340)
            .background(RoundedRectangle(cornerRadius: 28, style: .continuous).fill(.ultraThinMaterial))
            .background(RoundedRectangle(cornerRadius: 28, style: .continuous).fill(Color(red: 0.1, green: 0.1, blue: 0.11).opacity(0.78)))
            .overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).stroke(Color.white.opacity(0.18), lineWidth: 1))
            .shadow(color: .black.opacity(0.45), radius: 30, y: 14)
            .padding(.horizontal, 24)
            .scaleEffect(shown || Glass.calm ? 1 : 0.7)
            .opacity(shown ? 1 : 0)
        }
        .onAppear {
            Glass.windows += 1
            withAnimation(.spring(response: 0.34, dampingFraction: 0.72)) { shown = true }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { focused = true }
        }
        .onDisappear { Glass.windows = max(0, Glass.windows - 1) }
    }

    private func done() {
        let v = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !v.isEmpty else { return }
        save(String(v.prefix(80)))
    }
}

struct DriveAsk: Identifiable {
    enum Kind { case newFolder(MyTransfer?), renameFolder(DriveFolder), renameFile(MyTransfer) }
    let id = UUID()
    var kind: Kind
    var title: String
    var value: String
}

struct FolderLinkInfo: Identifiable { let id = UUID(); var name: String; var url: String }

struct PreviewItem: Identifiable {
    let id = UUID()
    var m: MyTransfer?
    var v: StuVersion?
    var title: String
}

struct DriveView: View {
    @EnvironmentObject var session: Session
    @EnvironmentObject var pro: ProStore
    @EnvironmentObject var router: Router
    @ObservedObject private var store = DriveStore.shared
    @ObservedObject private var upl = DriveUploader.shared
    @State private var list: [MyTransfer]?
    @State private var listErr = ""
    @State private var nav = "all"
    @State private var sp: String?
    @State private var sf: String?
    @State private var query = ""
    @State private var places = false
    @State private var preview: PreviewItem?
    @State private var details: MyTransfer?
    @State private var detailsMail = false
    @State private var askOne = false
    @State private var ask: DriveAsk?
    @State private var folderLink: FolderLinkInfo?
    @State private var linkCopied = false
    @State private var delTransfer: MyTransfer?
    @State private var delFolder: DriveFolder?
    @State private var chooser = false
    @State private var photos = false
    @State private var files = false
    @State private var shareURL: URL?
    @State private var note = ""

    var body: some View {
        ZStack {
            ScrollView {
                VStack(spacing: 0) {
                    if !session.signedIn { AuthCard() }
                    else if !pro.isPro { MineView() }
                    else { Card { drive } }
                }
                .padding(.horizontal, 16).padding(.top, 4).padding(.bottom, SiteFooter.room + (upl.shown ? 90 : 0))
            }
            .refreshable { await load(); if nav == "studio" { await store.loadStudio(force: true) }; Glass.tap(.soft) }
            .scrollDismissesKeyboard(.interactively)

            if upl.shown {
                VStack { Spacer(); uploadCard.padding(.horizontal, 16).padding(.bottom, SiteFooter.room + 6) }
                    .transition(.glassDrop).zIndex(3)
            }
            if places {
                GlassWindow(title: "MyDrive", close: { places = false }) { placesList }.zIndex(5)
            }
            if let p = preview {
                DrivePreview(item: p, close: { preview = nil },
                             onMail: { m in preview = nil; detailsMail = true; details = m },
                             onDetails: { m in preview = nil; detailsMail = false; details = m },
                             onRename: { m in ask = DriveAsk(kind: .renameFile(m), title: t("Rename"), value: m.name ?? "") },
                             onDelete: { m in delTransfer = m },
                             onNewFolder: { m in ask = DriveAsk(kind: .newFolder(m), title: t("New folder"), value: "") },
                             onMoved: { Task { await load() } })
                    .zIndex(6)
            }
            if let m = details {
                GlassWindow(title: m.name ?? "file", close: { details = nil }, onDelete: m.live && m.source == "link" ? { askOne = true } : nil) {
                    TransferWindow(m: m, isPro: pro.isPro, onChanged: { Task { await load() } }, close: { details = nil }, asking: $askOne, startMail: detailsMail)
                }
                .zIndex(7)
            }
            if let l = folderLink {
                GlassWindow(title: t("Link to") + " “\(l.name)”", close: { folderLink = nil; linkCopied = false }) { linkBody(l) }.zIndex(8)
            }
            if chooser {
                SourceDialog(title: t("Upload from"), photos: { chooser = false; photos = true }, files: { chooser = false; files = true }, cancel: { chooser = false })
                    .zIndex(9)
            }
            if let a = ask {
                AskDialog(title: a.title, value: a.value, save: { v in answer(a, v) }, cancel: { ask = nil })
                    .id(a.id).zIndex(9)
            }
        }
        .task(id: session.signedIn) {
            if session.signedIn { await load() } else { list = nil }
        }
        .onAppear { upl.onFinished = { Task { await load() } } }
        .confirmationDialog(binText(1, live: delTransfer?.live ?? true), isPresented: Binding(get: { delTransfer != nil }, set: { if !$0 { delTransfer = nil } }), titleVisibility: .visible) {
            Button(t("Delete"), role: .destructive) { if let m = delTransfer { deleteTransfer(m) } }
            Button(t("Cancel"), role: .cancel) {}
        }
        .confirmationDialog(delFolder.map { t("Delete the folder") + " “\($0.name)”? " + t("The files in it stay in My files.") } ?? "", isPresented: Binding(get: { delFolder != nil }, set: { if !$0 { delFolder = nil } }), titleVisibility: .visible) {
            Button(t("Delete folder"), role: .destructive) { if let f = delFolder { deleteFolder(f) } }
            Button(t("Cancel"), role: .cancel) {}
        }
        .sheet(isPresented: $photos) { PhotoPicker { p, e in upload(p, e) }.ignoresSafeArea() }
        .sheet(isPresented: $files) { FilePicker { p, e in upload(p, e) }.ignoresSafeArea() }
        .sheet(item: $shareURL) { u in ShareSheet(items: [u]).presentationDetents([.medium, .large]) }
    }

    // ---- not a Pro ----
    private var notPro: some View {
        VStack(spacing: 14) {
            LightBoldTitle(light: "My", bold: "Drive.")
            Text(t("MyDrive is part of Pro: your files and folders, Favorites and your Studio deliveries in one place."))
                .font(.system(size: 15)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
        }
    }

    // ---- the drive ----
    private var all: [MyTransfer] { (list ?? []).filter { !($0.stopped ?? false) } }
    private var got: [Received]? { pro.info?.received }
    private var openFolder: DriveFolder? { nav.hasPrefix("f:") ? store.folder(String(nav.dropFirst(2))) : nil }

    private func inNav(_ m: MyTransfer, _ k: String) -> Bool {
        if k.hasPrefix("f:") {
            let id = String(k.dropFirst(2))
            if id == store.favFolder?.id { return m.live && store.isFav(m) }
            return m.live && store.folderOf(m) == id
        }
        switch k {
        case "all": return m.live && store.folderOf(m) == nil
        case "expired": return !m.live
        case "mailed": return !(m.sentTo ?? []).isEmpty
        default: return true
        }
    }
    private func count(_ k: String) -> Int { all.filter { inNav($0, k) }.count }

    private var shown: [MyTransfer] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        return all.filter { m in
            guard inNav(m, nav) else { return false }
            guard !q.isEmpty else { return true }
            let words = [m.name, m.title] + (m.files ?? []).map { $0.name } + (m.sentTo ?? []).map { Optional($0) }
            return words.contains { ($0 ?? "").lowercased().contains(q) }
        }
        .sorted { (Dates.parse($0.created_at) ?? .distantPast) > (Dates.parse($1.created_at) ?? .distantPast) }
    }

    private var placeTitle: String {
        if let f = openFolder { return f.isFav ? t("Favorites") : f.name }
        switch nav {
        case "got": return t("Received")
        case "expired": return t("Expired")
        case "mailed": return t("Shared")
        case "studio": return stuTitle
        case "bin": return t("Bin")
        default: return t("My files")
        }
    }

    private var drive: some View {
        VStack(spacing: 14) {
            // Upload · New transfer · New folder, three even tiles (the website's .dv-acts3)
            HStack(spacing: 8) {
                actTile(t("Upload"), "icloud.and.arrow.up", accent: true) {
                    if UploadEngine.shared.active { note = t("Another upload is running. Wait for it to finish.") } else { note = ""; chooser = true }
                }
                actTile(t("New transfer"), "paperplane") { Glass.tap(.soft); withAnimation(Glass.spring) { router.tab = .send } }
                actTile(t("New folder"), "folder.badge.plus") { ask = DriveAsk(kind: .newFolder(nil), title: t("New folder"), value: "") }
            }
            if !note.isEmpty { Text(note).font(.system(size: 13)).foregroundStyle(Theme.redHi).multilineTextAlignment(.center) }

            // the place's title, with the drawer of places beside it
            HStack(spacing: 10) {
                Button { places = true } label: { Image(systemName: "sidebar.left") }.buttonStyle(RoundStyle(size: 38)).accessibilityLabel(t("Places"))
                if nav == "studio" && sp != nil {
                    Button { stuUp() } label: { Image(systemName: "chevron.left") }.buttonStyle(RoundStyle(size: 38)).accessibilityLabel(t("Back"))
                }
                Text(placeTitle).font(jost(24, 600)).foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.7)
                Spacer(minLength: 4)
                if let f = openFolder {
                    Button { getLink(f) } label: { Image(systemName: "link") }.buttonStyle(RoundStyle(size: 38)).accessibilityLabel(t("Get link"))
                    if !f.isFav {
                        Menu { folderActions(f) } label: { moreIcon(38) }
                    }
                }
            }
            if nav != "bin" { GlassField(placeholder: nav == "studio" ? t("Search the Studio") : t("Search in your files"), text: $query) }

            if !listErr.isEmpty { Text(listErr).font(.system(size: 13)).foregroundStyle(Theme.redHi).multilineTextAlignment(.center) }
            if nav == "got" { receivedList }
            else if nav == "studio" { studioList }
            else if nav == "bin" { BinList { Task { await load() } } }
            else if list == nil { ProgressView().tint(Theme.text).padding(30) }
            else { filesList }
        }
    }

    private func actTile(_ title: String, _ icon: String, accent: Bool = false, _ go: @escaping () -> Void) -> some View {
        Button { go() } label: {
            VStack(spacing: 7) {
                Image(systemName: icon).font(.system(size: 20, weight: .medium)).foregroundStyle(accent ? Theme.redHi : Theme.muted)
                Text(title).font(.system(size: 12, weight: .medium)).foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.8)
            }
            .frame(maxWidth: .infinity, minHeight: 70)
            .padding(.horizontal, 4)
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(accent ? Theme.red.opacity(0.16) : Color.white.opacity(0.06)))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(accent ? Theme.red.opacity(0.38) : Theme.edge, lineWidth: 1))
            .contentShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
        .buttonStyle(PressRow())
    }

    private func moreIcon(_ s: CGFloat = 34) -> some View {
        Image(systemName: "ellipsis").font(.system(size: 15, weight: .semibold)).foregroundStyle(Theme.text)
            .frame(width: s, height: s).background(Circle().fill(Theme.glass)).overlay(Circle().stroke(Theme.edge))
            .contentShape(Circle())
    }

    private func kindTile(_ k: String, many: Bool = false, dim: Bool = false) -> some View {
        let c = DriveKind.color(k)
        return Image(systemName: DriveKind.icon(k, many: many)).font(.system(size: 16, weight: .medium)).foregroundStyle(dim ? Theme.dim : c)
            .frame(width: 40, height: 40)
            .background(RoundedRectangle(cornerRadius: 11, style: .continuous).fill((dim ? Color.white : c).opacity(dim ? 0.06 : 0.16)))
    }

    private func rowBack<V: View>(_ v: V) -> some View {
        v.padding(10)
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color.black.opacity(0.22)))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Theme.edge))
    }

    // ---- the places, as the website's drawer ----
    private var placesList: some View {
        VStack(spacing: 6) {
            placeRow("all", "folder", t("My files"), count("all"))
            if let g = got { placeRow("got", "tray.and.arrow.down", t("Received"), g.count) }
            placeRow("expired", "xmark.circle", t("Expired"), count("expired"))
            placeRow("mailed", "person.2", t("Shared"), count("mailed"))
            placeRow("bin", "trash", t("Bin"), nil)
            SectionHead(text: t("Folders")).padding(.top, 6)
            if let fv = store.favFolder { placeRow("f:" + fv.id, "star", t("Favorites"), count("f:" + fv.id), tint: driveGold) }
            placeRow("studio", "music.note.list", t("Studio Delivery"), store.stuP?.count, tint: DriveKind.color("studio"))
            ForEach(store.plain) { f in
                placeRow("f:" + f.id, "folder", f.name, count("f:" + f.id), tint: DriveKind.color("folder"))
                    .contextMenu { folderActions(f) }
            }
            // what is kept now, as the website's foot of the column
            let act = all.filter { $0.live }
            let actSz = act.reduce(Int64(0)) { $0 + Int64($1.size ?? 0) }
            let allSz = all.reduce(Int64(0)) { $0 + Int64($1.size ?? 0) }
            VStack(spacing: 6) {
                Text(t("Kept now")).font(.system(size: 11, weight: .semibold)).kerning(1.2).foregroundStyle(Theme.dim)
                Text(sizeText(actSz)).font(.system(size: 18, weight: .bold)).foregroundStyle(Theme.text)
                Text("\(t("in")) \(act.count) \(act.count == 1 ? t("transfer") : t("transfers")) · \(t("all time")) \(sizeText(allSz))")
                    .font(.system(size: 12)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
                ProgressBar(value: allSz > 0 ? Double(actSz) / Double(allSz) : 0)
            }
            .frame(maxWidth: .infinity).padding(14).padding(.top, 6)
        }
    }

    private func placeRow(_ key: String, _ icon: String, _ title: String, _ n: Int?, tint: Color = Theme.text) -> some View {
        let on = nav == key
        return Button {
            Glass.tap(.soft)
            nav = key; sp = nil; sf = nil; query = ""
            if key == "studio" { Task { await store.loadStudio(force: true) } }
            places = false
        } label: {
            HStack(spacing: 12) {
                Image(systemName: on && icon != "music.note.list" ? icon + ".fill" : icon).font(.system(size: 16, weight: .medium)).foregroundStyle(tint).frame(width: 24)
                Text(title).font(.system(size: 15, weight: on ? .semibold : .regular)).foregroundStyle(Theme.text).lineLimit(1)
                Spacer()
                if let n { Text("\(n)").font(.system(size: 13, design: .monospaced)).foregroundStyle(Theme.muted) }
            }
            .padding(.horizontal, 14).frame(height: 46)
            .background(RoundedRectangle(cornerRadius: 15, style: .continuous).fill(on ? Color.white.opacity(0.14) : Color.clear))
            .overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(on ? Color.white.opacity(0.2) : Color.clear))
            .contentShape(Rectangle())
        }
        .buttonStyle(PressRow())
    }

    // ---- files ----
    @ViewBuilder private var filesList: some View {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        let folds = nav == "all" ? store.plain.filter { q.isEmpty || $0.name.lowercased().contains(q) } : []
        let items = shown
        if items.isEmpty && folds.isEmpty {
            VStack(spacing: 10) {
                Image(systemName: openFolder != nil ? "folder" : "square.on.square").font(.system(size: 26)).foregroundStyle(Theme.dim)
                Text(openFolder != nil ? t("This folder is empty. Upload, or move files here.") : all.isEmpty ? t("Nothing sent yet. What you send shows here.") : t("Nothing here."))
                    .font(.system(size: 15)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
            }
            .frame(maxWidth: .infinity).padding(24)
        } else {
            LazyVStack(spacing: 8) {
                ForEach(folds) { f in folderRow(f).transition(.glassDrop) }
                ForEach(items) { m in fileRow(m).transition(.glassDrop) }
            }
        }
    }

    private func folderRow(_ f: DriveFolder) -> some View {
        let n = count("f:" + f.id)
        return rowBack(HStack(spacing: 10) {
            HStack(spacing: 12) {
                kindTile("folder")
                VStack(alignment: .leading, spacing: 2) {
                    Text(f.name).font(.system(size: 15, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1)
                    Text(n == 1 ? t("1 file") : "\(n) \(t("files"))").font(.system(size: 12)).foregroundStyle(Theme.dim)
                }
                Spacer(minLength: 4)
            }
            .contentShape(Rectangle())
            .onTapGesture { Glass.tap(.soft); withAnimation(Glass.spring) { nav = "f:" + f.id; query = "" } }
            Menu { folderActions(f) } label: { moreIcon() }
        })
        .contextMenu { folderActions(f) }
    }

    private func fileRow(_ m: MyTransfer) -> some View {
        let k = DriveKind.of(m)
        let many = (m.files?.count ?? 0) > 1
        let fv = store.isFav(m)
        return rowBack(HStack(spacing: 8) {
            HStack(spacing: 12) {
                kindTile(k, many: many, dim: !m.live)
                VStack(alignment: .leading, spacing: 2) {
                    Text(m.name ?? "file").font(.system(size: 15, weight: .semibold)).foregroundStyle(m.live ? Theme.text : Theme.muted).lineLimit(1)
                    Text([t("Sent") + " " + driveDate(m.created_at), sizeText(Int64(m.size ?? 0)), many ? "\(m.files?.count ?? 0) \(t("files"))" : "", m.live ? "" : (m.deleted == true ? t("Deleted") : t("Expired"))].filter { !$0.isEmpty }.joined(separator: " · "))
                        .font(.system(size: 12)).foregroundStyle(Theme.dim).lineLimit(1)
                }
                Spacer(minLength: 4)
            }
            .contentShape(Rectangle())
            .onTapGesture { tap(m) }
            if m.live && m.token != nil {
                Button { toggleFav(m) } label: {
                    Image(systemName: fv ? "star.fill" : "star").font(.system(size: 17, weight: .medium))
                        .foregroundStyle(fv ? driveGold : Theme.muted.opacity(0.8))
                        .frame(width: 34, height: 34).contentShape(Circle())
                }
                .buttonStyle(FootPress())
                .accessibilityLabel(fv ? t("Remove from Favorites") : t("Add to Favorites"))
            }
            Menu { fileActions(m) } label: { moreIcon() }
        })
        .contextMenu { fileActions(m) }
    }

    @ViewBuilder private func fileActions(_ m: MyTransfer) -> some View {
        if m.live, let tok = m.token {
            Button { UIPasteboard.general.string = Config.page + tok; Glass.tap(.soft) } label: { Label(t("Copy link"), systemImage: "link") }
            if m.source == "link" {
                Button { detailsMail = true; details = m } label: { Label(t("Send by email"), systemImage: "envelope") }
            }
            Button { toggleFav(m) } label: { Label(store.isFav(m) ? t("Remove from Favorites") : t("Add to Favorites"), systemImage: store.isFav(m) ? "star.slash" : "star") }
            Menu { moveItems(m) } label: { Label(t("Move to folder"), systemImage: "folder") }
            Button { if let u = URL(string: Config.page + tok) { UIApplication.shared.open(u) } } label: { Label(t("Open the page"), systemImage: "arrow.up.right.square") }
            if m.source == "link" {
                Button { ask = DriveAsk(kind: .renameFile(m), title: t("Rename"), value: m.name ?? "") } label: { Label(t("Rename"), systemImage: "pencil") }
            }
        }
        Button { detailsMail = false; details = m } label: { Label(t("Details"), systemImage: "info.circle") }
        if m.live && m.token != nil && m.source == "link" {
            Divider()
            Button(role: .destructive) { delTransfer = m } label: { Label(t("Delete"), systemImage: "trash") }
        }
    }

    @ViewBuilder private func moveItems(_ m: MyTransfer) -> some View {
        let cur = store.folderOf(m)
        ForEach(store.plain) { f in
            Button { move(m, f.id) } label: { Label(f.name, systemImage: cur == f.id ? "checkmark" : "folder") }
        }
        if cur != nil {
            Button { move(m, nil) } label: { Label(t("My files"), systemImage: "tray") }
        }
        Button { ask = DriveAsk(kind: .newFolder(m), title: t("New folder"), value: "") } label: { Label(t("New folder"), systemImage: "folder.badge.plus") }
    }

    @ViewBuilder private func folderActions(_ f: DriveFolder) -> some View {
        Button { Glass.tap(.soft); places = false; nav = "f:" + f.id; query = "" } label: { Label(t("Open"), systemImage: f.isFav ? "star" : "folder") }
        Button { getLink(f) } label: { Label(t("Get link"), systemImage: "link") }
        if !f.isFav {
            Button { ask = DriveAsk(kind: .renameFolder(f), title: t("Rename"), value: f.name) } label: { Label(t("Rename"), systemImage: "pencil") }
            Divider()
            Button(role: .destructive) { delFolder = f } label: { Label(t("Delete folder"), systemImage: "trash") }
        }
    }

    // ---- what came to the Pro's page ----
    @ViewBuilder private var receivedList: some View {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        let g = (got ?? []).filter { r in q.isEmpty || [r.sender_name, r.sender_email, r.message].contains { ($0 ?? "").lowercased().contains(q) } }
        if g.isEmpty {
            Text(t("Nothing received yet. Your page's link is in Settings: send it to someone and their files show up here."))
                .font(.system(size: 15)).foregroundStyle(Theme.muted).multilineTextAlignment(.center).padding(24)
        } else {
            LazyVStack(spacing: 8) {
                ForEach(g) { r in
                    Button { if let b = r.bundle { Router.shared?.open(Config.page + b) } } label: {
                        rowBack(HStack(spacing: 12) {
                            Image(systemName: "arrow.down").font(.system(size: 16, weight: .semibold)).foregroundStyle(Theme.ok)
                                .frame(width: 40, height: 40).background(RoundedRectangle(cornerRadius: 11, style: .continuous).fill(Theme.ok.opacity(0.16)))
                            VStack(alignment: .leading, spacing: 2) {
                                Text(r.sender_name ?? r.sender_email ?? "?").font(.system(size: 15, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1)
                                Text(["\(Int(r.files ?? 0)) \(t("files"))", sizeText(Int64(r.bytes ?? 0)), driveDate(r.created_at)].joined(separator: " · "))
                                    .font(.system(size: 12)).foregroundStyle(Theme.dim).lineLimit(1)
                                if let msg = r.message, !msg.isEmpty { Text(msg).font(.system(size: 13)).foregroundStyle(Theme.muted).lineLimit(2) }
                            }
                            Spacer(minLength: 4)
                            Image(systemName: "chevron.right").font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.dim)
                        })
                    }
                    .buttonStyle(PressRow())
                }
            }
        }
    }

    // ---- Studio Delivery: the projects as folders, their folders and tracks (each its newest version) ----
    private var stuProject: StuProject? { sp.flatMap { id in store.stuP?.first { $0.id == id } } }
    private var stuTitle: String {
        guard let p = stuProject else { return t("Studio Delivery") }
        if let id = sf, let f = store.stuF.first(where: { $0.id == id }) { return f.name ?? "Untitled" }
        return p.title ?? "Untitled"
    }
    private func stuUp() {
        Glass.tap(.soft)
        withAnimation(Glass.spring) {
            if let id = sf { sf = store.stuF.first(where: { $0.id == id })?.parent_id } else { sp = nil }
        }
    }

    @ViewBuilder private var studioList: some View {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        if let ps = store.stuP {
            if let p = stuProject {
                let folds = store.stuF.filter { $0.project_id == p.id && $0.parent_id == sf && (q.isEmpty || ($0.name ?? "").lowercased().contains(q)) }
                let tracks = store.stuT.filter { $0.project_id == p.id && $0.folder_id == sf && (q.isEmpty || ($0.title ?? "").lowercased().contains(q)) }
                if folds.isEmpty && tracks.isEmpty {
                    Text(t("Nothing here.")).font(.system(size: 15)).foregroundStyle(Theme.muted).padding(24)
                } else {
                    LazyVStack(spacing: 8) {
                        ForEach(folds) { f in
                            let n = store.stuT.filter { $0.folder_id == f.id }.count
                            Button { Glass.tap(.soft); withAnimation(Glass.spring) { sf = f.id } } label: {
                                stuRow("folder", DriveKind.color("studio"), f.name ?? "Untitled", n == 1 ? t("1 file") : "\(n) \(t("files"))")
                            }.buttonStyle(PressRow())
                        }
                        ForEach(tracks) { tr in
                            let v = store.stuV[tr.id]
                            let k = v.map { DriveKind.of(name: $0.file_name ?? "", type: $0.mime) } ?? "other"
                            Button { if let v { preview = PreviewItem(m: nil, v: v, title: tr.title ?? v.file_name ?? "Untitled") } } label: {
                                stuRow(DriveKind.icon(k), DriveKind.color(k), tr.title ?? v?.file_name ?? "Untitled", verLine(v))
                                    .opacity(v == nil ? 0.5 : 1)
                            }.buttonStyle(PressRow()).disabled(v == nil)
                        }
                    }
                }
            } else {
                let list = ps.filter { q.isEmpty || [$0.title, $0.artist].contains { ($0 ?? "").lowercased().contains(q) } }
                if list.isEmpty {
                    Text(ps.isEmpty ? t("No projects in the Studio yet.") : t("Nothing here.")).font(.system(size: 15)).foregroundStyle(Theme.muted).multilineTextAlignment(.center).padding(24)
                } else {
                    LazyVStack(spacing: 8) {
                        ForEach(list) { p in
                            let n = store.stuT.filter { $0.project_id == p.id }.count
                            Button { Glass.tap(.soft); withAnimation(Glass.spring) { sp = p.id; sf = nil; query = "" } } label: {
                                stuRow("folder", DriveKind.color("studio"), p.title ?? "Untitled", [p.artist ?? "", n == 1 ? t("1 file") : "\(n) \(t("files"))"].filter { !$0.isEmpty }.joined(separator: " · "))
                            }.buttonStyle(PressRow())
                        }
                    }
                }
            }
        } else {
            ProgressView().tint(Theme.text).padding(30).task { await store.loadStudio() }
        }
    }

    private func verLine(_ v: StuVersion?) -> String {
        guard let v else { return t("No preview for this file.") }
        var parts: [String] = ["v\(Int(v.n ?? 1))"]
        if let l = v.label, !l.isEmpty { parts.append(l) }
        parts.append(sizeText(Int64(v.size ?? 0)))
        return parts.joined(separator: " · ")
    }

    private func stuRow(_ icon: String, _ c: Color, _ name: String, _ sub: String) -> some View {
        rowBack(HStack(spacing: 12) {
            Image(systemName: icon).font(.system(size: 16, weight: .medium)).foregroundStyle(c)
                .frame(width: 40, height: 40).background(RoundedRectangle(cornerRadius: 11, style: .continuous).fill(c.opacity(0.16)))
            VStack(alignment: .leading, spacing: 2) {
                Text(name).font(.system(size: 15, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1)
                Text(sub).font(.system(size: 12)).foregroundStyle(Theme.dim).lineLimit(1)
            }
            Spacer(minLength: 4)
            Image(systemName: "chevron.right").font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.dim)
        })
        .contentShape(Rectangle())
    }

    // ---- a folder's link ----
    private func linkBody(_ l: FolderLinkInfo) -> some View {
        VStack(spacing: 12) {
            Text(l.url).font(.system(size: 14, design: .monospaced)).foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.7).textSelection(.enabled)
                .padding(.horizontal, 16).frame(maxWidth: .infinity, minHeight: 46)
                .background(Capsule().fill(Color.black.opacity(0.25))).overlay(Capsule().stroke(Theme.edge))
            Text(t("It always shows what is in the folder now.")).font(.system(size: 13)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
            HStack(spacing: 10) {
                Button { shareURL = URL(string: l.url) } label: { Label(t("Share"), systemImage: "square.and.arrow.up").frame(maxWidth: .infinity) }.buttonStyle(PillStyle())
                Button { UIPasteboard.general.string = l.url; linkCopied = true; Glass.tap(.soft) } label: {
                    Label(linkCopied ? t("Copied") : t("Copy link"), systemImage: linkCopied ? "checkmark" : "link").frame(maxWidth: .infinity)
                }.buttonStyle(PillStyle(main: true))
            }
        }
    }

    // ---- the upload's small card at the foot ----
    private var uploadCard: some View {
        let p = upl.total > 0 ? Double(upl.done) / Double(upl.total) : 0
        return VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 10) {
                Text(upl.running ? t("Uploading") + " \(min(upl.i + 1, upl.n)) \(t("of")) \(upl.n)" : upl.ok > 0 ? (upl.ok == 1 ? t("1 file uploaded") : "\(upl.ok) \(t("files uploaded"))") : t("Nothing was uploaded"))
                    .font(.system(size: 15, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1)
                Spacer()
                if upl.running {
                    Button { upl.stop() } label: { Text(t("Stop")).font(.system(size: 13, weight: .semibold)) }.buttonStyle(SmallPill())
                } else {
                    if !upl.failed.isEmpty { Button { upl.again() } label: { Text(t("Try again")).font(.system(size: 13, weight: .semibold)) }.buttonStyle(SmallPill()) }
                    Button { upl.dismiss() } label: { Image(systemName: "xmark") }.buttonStyle(RoundStyle(size: 30))
                }
            }
            if upl.running {
                Text("\(upl.name) · \(Int(p * 100))%").font(.system(size: 12, design: .monospaced)).foregroundStyle(Theme.dim).lineLimit(1)
                ProgressBar(value: p)
                if !upl.left.isEmpty { Text(upl.left).font(.system(size: 12)).foregroundStyle(Theme.muted).lineLimit(1) }
            } else if !upl.err.isEmpty {
                Text(upl.err).font(.system(size: 12)).foregroundStyle(Theme.redHi).lineLimit(3)
            }
        }
        .padding(14)
        .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(.ultraThinMaterial))
        .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Color(red: 0.1, green: 0.1, blue: 0.11).opacity(0.7)))
        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(Color.white.opacity(0.16), lineWidth: 1))
        .shadow(color: .black.opacity(0.4), radius: 20, y: 10)
    }

    // ---- actions ----
    private func load() async {
        await store.load()
        do {
            let l = try await API.myTransfersByUpload()
            withAnimation(Glass.spring) { list = l }
            listErr = ""
        } catch {
            listErr = error.localizedDescription
            if list == nil { list = [] }
        }
        if openFolder == nil && nav.hasPrefix("f:") { nav = "all" }
        if nav == "got" && got == nil { nav = "all" }
    }

    private func tap(_ m: MyTransfer) {
        Glass.tap(.soft)
        if m.live && m.token != nil { preview = PreviewItem(m: m, v: nil, title: m.name ?? "file") } else { detailsMail = false; details = m }
    }

    private func toggleFav(_ m: MyTransfer) {
        Glass.tap(.soft)
        Task { do { try await store.toggleFav(m) } catch { listErr = error.localizedDescription } }
    }

    private func move(_ m: MyTransfer, _ id: String?) {
        Task {
            do { try await store.move(m, to: id); Glass.tap(.soft) } catch { listErr = error.localizedDescription }
        }
    }

    private func getLink(_ f: DriveFolder) {
        places = false
        Task {
            do { let u = try await store.share(f); linkCopied = false; folderLink = FolderLinkInfo(name: f.isFav ? t("Favorites") : f.name, url: u) }
            catch { listErr = error.localizedDescription }
        }
    }

    private func answer(_ a: DriveAsk, _ v: String) {
        ask = nil
        Task {
            do {
                switch a.kind {
                case .newFolder(let m):
                    let f = try await store.newFolder(v)
                    if let m { try await store.move(m, to: f.id) }
                case .renameFolder(let f):
                    try await store.rename(f, v)
                case .renameFile(let m):
                    guard let tok = m.cover ?? m.token else { return }
                    _ = try await API.rest("rpc/roar_transfer_rename", method: "POST", body: ["t": tok, "n": v])
                    await load()
                }
                Glass.tap(.medium)
            } catch { listErr = error.localizedDescription }
        }
    }

    private func deleteTransfer(_ m: MyTransfer) {
        delTransfer = nil
        Task {
            do { try await API.bin([m]); Glass.tap(.medium); if preview?.m?.id == m.id { preview = nil }; await load() }
            catch { listErr = error.localizedDescription }
        }
    }

    private func deleteFolder(_ f: DriveFolder) {
        delFolder = nil
        Task {
            do { try await store.delete(f); if nav == "f:" + f.id { nav = "all" }; Glass.tap(.medium) }
            catch { listErr = error.localizedDescription }
        }
    }

    private func upload(_ p: [Picked], _ e: [String]) {
        note = e.joined(separator: "\n")
        guard !p.isEmpty else { return }
        let folder = openFolder.flatMap { $0.isFav ? nil : $0.id }
        upl.onFinished = { Task { await load() } }
        withAnimation(Glass.spring) { upl.start(p, folder: folder, days: pro.isPro ? 30 : 7, notify: pro.mails.downloads ?? true) }
    }
}

// ---- the preview (the website's dvPreview / stuPreview): the file big, a player for video and sound, and under it
// only round glass buttons ----
struct DrivePreview: View {
    var item: PreviewItem
    var close: () -> Void
    var onMail: (MyTransfer) -> Void
    var onDetails: (MyTransfer) -> Void
    var onRename: (MyTransfer) -> Void
    var onDelete: (MyTransfer) -> Void
    var onNewFolder: (MyTransfer) -> Void
    var onMoved: () -> Void
    @EnvironmentObject var downloads: Downloads
    @ObservedObject private var store = DriveStore.shared
    @State private var files: [LinkFile] = []
    @State private var i = 0
    @State private var loading = true
    @State private var err = ""
    @State private var copied = false
    @State private var shown = false

    private var file: LinkFile? { files.indices.contains(i) ? files[i] : nil }

    var body: some View {
        ZStack {
            Color.black.opacity(shown ? 0.55 : 0).ignoresSafeArea().onTapGesture { dismiss() }
            VStack(spacing: 14) {
                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(files.count > 1 ? (file?.displayName ?? item.title) : item.title).font(.system(size: 17, weight: .bold)).foregroundStyle(Theme.text).lineLimit(1)
                        Text(subLine).font(.system(size: 12)).foregroundStyle(Theme.muted).lineLimit(1)
                    }
                    Spacer()
                    Button { dismiss() } label: { Image(systemName: "xmark") }.buttonStyle(RoundStyle(size: 34)).accessibilityLabel(t("Close"))
                }
                stage
                    .frame(maxWidth: .infinity)
                    .frame(height: 330)
                    .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color.black.opacity(0.35)))
                    .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                    .overlay {
                        if files.count > 1 {
                            HStack {
                                Button { step(-1) } label: { Image(systemName: "chevron.left") }.buttonStyle(RoundStyle(size: 36))
                                Spacer()
                                Button { step(1) } label: { Image(systemName: "chevron.right") }.buttonStyle(RoundStyle(size: 36))
                            }
                            .padding(.horizontal, 8)
                        }
                    }
                    .simultaneousGesture(DragGesture(minimumDistance: 30).onEnded { g in
                        guard files.count > 1, abs(g.translation.width) > 60, abs(g.translation.width) > abs(g.translation.height) * 1.5 else { return }
                        step(g.translation.width < 0 ? 1 : -1)
                    })
                if !err.isEmpty { Text(err).font(.system(size: 13)).foregroundStyle(Theme.redHi).multilineTextAlignment(.center) }
                if let f = file, let st = downloads.items[f.id]?.state { Text(stateText(st)).font(.system(size: 12)).foregroundStyle(Theme.muted) }
                if item.m != nil { transferActs } else { studioActs }
            }
            .padding(18)
            .frame(maxWidth: 560)
            .background(RoundedRectangle(cornerRadius: 30, style: .continuous).fill(.ultraThinMaterial))
            .background(RoundedRectangle(cornerRadius: 30, style: .continuous).fill(Color(red: 0.1, green: 0.1, blue: 0.11).opacity(0.82)))
            .overlay(RoundedRectangle(cornerRadius: 30, style: .continuous).stroke(Color.white.opacity(0.18), lineWidth: 1))
            .shadow(color: .black.opacity(0.45), radius: 30, y: 14)
            .padding(.horizontal, 12)
            .scaleEffect(shown || Glass.calm ? 1 : 0.7)
            .opacity(shown ? 1 : 0)
        }
        .onAppear { Glass.windows += 1; withAnimation(.spring(response: 0.34, dampingFraction: 0.72)) { shown = true } }
        .onDisappear { Glass.windows = max(0, Glass.windows - 1) }
        .task(id: item.id) { await load() }
    }

    private var subLine: String {
        if let v = item.v { return "v\(Int(v.n ?? 1)) · " + sizeText(Int64(v.size ?? 0)) + " · " + t("Studio Delivery") }
        guard let m = item.m else { return "" }
        if files.count > 1 { return "\(i + 1) / \(files.count) · " + (m.name ?? "") }
        return sizeText(Int64(m.size ?? 0)) + " · " + leftText(m.expires)
    }

    @ViewBuilder private var stage: some View {
        if loading {
            ProgressView().tint(Theme.text)
        } else if let f = file, let v = f.view ?? f.url, let u = URL(string: v) {
            let k = DriveKind.of(name: f.displayName, type: f.type)
            if k == "image" && f.view != nil {
                AsyncImage(url: u) { img in img.resizable().scaledToFit() } placeholder: { ProgressView().tint(Theme.text) }
                    .id(u)
            } else if k == "video" && f.view != nil {
                VideoStage(url: u).id(u)
            } else if k == "audio" && f.view != nil {
                AudioPlayerView(url: u, name: f.displayName).id(u).padding(16)
            } else {
                noPreview(f.displayName, f.bytes, k)
            }
        } else if let f = file {
            noPreview(f.displayName, f.bytes, DriveKind.of(name: f.displayName, type: f.type))
        } else {
            VStack(spacing: 8) {
                Image(systemName: "doc").font(.system(size: 30)).foregroundStyle(Theme.dim)
                Text(err.isEmpty ? t("No preview for this file.") : err).font(.system(size: 14)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
            }.padding(20)
        }
    }

    private func noPreview(_ name: String, _ size: Int64, _ k: String) -> some View {
        VStack(spacing: 8) {
            Image(systemName: DriveKind.icon(k)).font(.system(size: 34)).foregroundStyle(DriveKind.color(k))
            Text(name).font(.system(size: 15, weight: .semibold)).foregroundStyle(Theme.text).multilineTextAlignment(.center).lineLimit(3)
            Text(sizeText(size)).font(.system(size: 12, design: .monospaced)).foregroundStyle(Theme.dim)
        }.padding(20)
    }

    private func roundIcon(_ s: String, tint: Color = Theme.text) -> some View {
        Image(systemName: s).font(.system(size: 17, weight: .medium)).foregroundStyle(tint)
            .frame(width: 44, height: 44).background(Circle().fill(Theme.glass)).overlay(Circle().stroke(Theme.edge)).contentShape(Circle())
    }

    @ViewBuilder private var transferActs: some View {
        if let m = item.m {
            let fv = store.isFav(m)
            HStack(spacing: 10) {
                Button { if let tok = m.token { UIPasteboard.general.string = Config.page + tok; copied = true; Glass.tap(.soft) } } label: { Image(systemName: copied ? "checkmark" : "link") }
                    .buttonStyle(RoundStyle(size: 44, tint: copied ? Theme.ok : Theme.text)).accessibilityLabel(t("Copy link"))
                if m.source == "link" {
                    Button { onMail(m) } label: { Image(systemName: "envelope") }.buttonStyle(RoundStyle(size: 44)).accessibilityLabel(t("Send by email"))
                }
                if let f = file, f.url != nil {
                    if f.isMedia {
                        Menu {
                            Button { downloads.start(f, toPhotos: true) } label: { Label(t("Save to Photos"), systemImage: "photo.on.rectangle") }
                            Button { downloads.start(f, toPhotos: false) } label: { Label(t("Save to Files"), systemImage: "folder") }
                        } label: { roundIcon("arrow.down") }
                        .accessibilityLabel(t("Download"))
                    } else {
                        Button { downloads.start(f, toPhotos: false) } label: { Image(systemName: "arrow.down") }.buttonStyle(RoundStyle(size: 44)).accessibilityLabel(t("Download"))
                    }
                }
                Button { Glass.tap(.soft); Task { try? await store.toggleFav(m) } } label: { Image(systemName: fv ? "star.fill" : "star") }
                    .buttonStyle(RoundStyle(size: 44, tint: fv ? driveGold : Theme.text)).accessibilityLabel(fv ? t("Remove from Favorites") : t("Add to Favorites"))
                Menu {
                    let cur = store.folderOf(m)
                    ForEach(store.plain) { f in
                        Button { Task { try? await store.move(m, to: f.id); onMoved() } } label: { Label(f.name, systemImage: cur == f.id ? "checkmark" : "folder") }
                    }
                    if cur != nil { Button { Task { try? await store.move(m, to: nil); onMoved() } } label: { Label(t("My files"), systemImage: "tray") } }
                    Button { onNewFolder(m) } label: { Label(t("New folder"), systemImage: "folder.badge.plus") }
                } label: { roundIcon("folder") }
                .accessibilityLabel(t("Move to folder"))
                Menu {
                    if m.source == "link" { Button { onRename(m) } label: { Label(t("Rename"), systemImage: "pencil") } }
                    Button { onDetails(m) } label: { Label(t("Details"), systemImage: "info.circle") }
                    if m.source == "link" {
                        Divider()
                        Button(role: .destructive) { onDelete(m) } label: { Label(t("Delete"), systemImage: "trash") }
                    }
                } label: { roundIcon("ellipsis") }
                .accessibilityLabel(t("More"))
            }
        }
    }

    @ViewBuilder private var studioActs: some View {
        if let v = item.v {
            HStack(spacing: 10) {
                Button { Task { await studioLink(v, mail: false) } } label: { Image(systemName: copied ? "checkmark" : "link") }
                    .buttonStyle(RoundStyle(size: 44, tint: copied ? Theme.ok : Theme.text)).accessibilityLabel(t("Copy link"))
                Button { Task { await studioLink(v, mail: true) } } label: { Image(systemName: "envelope") }.buttonStyle(RoundStyle(size: 44)).accessibilityLabel(t("Send by email"))
                Button { Task { await studioDownload(v) } } label: { Image(systemName: "arrow.down") }.buttonStyle(RoundStyle(size: 44)).accessibilityLabel(t("Download"))
                Button { if let u = URL(string: "https://studio.roartransfer.com/#t/" + v.track_id) { UIApplication.shared.open(u) } } label: { Image(systemName: "arrow.up.right.square") }
                    .buttonStyle(RoundStyle(size: 44)).accessibilityLabel(t("Open in the Studio"))
            }
        }
    }

    private func stateText(_ s: Downloads.State) -> String {
        switch s {
        case .waiting: return ""
        case .loading(let p): return t("Downloading") + " \(Int(p * 100))%"
        case .saving: return t("Saving to Photos…")
        case .inPhotos: return t("Saved to Photos")
        case .inFiles: return t("Saved in Files")
        case .failed(let m): return t(m)
        }
    }

    private func step(_ d: Int) {
        guard files.count > 1 else { return }
        Glass.tap(.soft)
        withAnimation(Glass.spring) { i = (i + d + files.count) % files.count }
    }

    private func load() async {
        loading = true; err = ""
        if let m = item.m, let tok = m.token {
            do {
                let info = try await API.link(tok)
                if let e = info.error { err = e == "expired" ? t("This transfer has ended") : t(e) } else { files = info.allFiles }
            } catch { err = t("Could not reach RoarTransfer. Check the connection and try again.") }
        } else if let v = item.v {
            do {
                let d = try await API.studio(["action": "url", "version": v.id])
                if let u = d["url"] as? String {
                    files = [LinkFile(token: "stu-" + v.id, name: v.file_name ?? item.title, size: v.size, type: v.mime, view: u)]
                }
            } catch { err = error.localizedDescription }
        }
        loading = false
    }

    private func studioLink(_ v: StuVersion, mail: Bool) async {
        do {
            let l = try await store.stuLink(v)
            if mail {
                let ok = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-._~"))
                let s = (item.title).addingPercentEncoding(withAllowedCharacters: ok) ?? ""
                let b = l.addingPercentEncoding(withAllowedCharacters: ok) ?? ""
                if let u = URL(string: "mailto:?subject=\(s)&body=\(b)") { await UIApplication.shared.open(u) }
            } else {
                UIPasteboard.general.string = l; copied = true; Glass.tap(.soft)
            }
        } catch { err = error.localizedDescription }
    }

    private func studioDownload(_ v: StuVersion) async {
        do {
            let d = try await API.studio(["action": "url", "version": v.id, "download": true])
            guard let u = d["url"] as? String else { return }
            let f = LinkFile(token: "stu-" + v.id, name: v.file_name ?? item.title, size: v.size, type: v.mime, url: u)
            downloads.start(f, toPhotos: f.isMedia)
            Glass.tap(.soft)
        } catch { err = error.localizedDescription }
    }

    private func dismiss() {
        withAnimation(.easeIn(duration: 0.16)) { shown = false }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.17) { close() }
    }
}

// a video in the preview, with the phone's own controls
struct VideoStage: View {
    var url: URL
    @State private var player: AVPlayer?
    var body: some View {
        Group {
            if let player { VideoPlayer(player: player) } else { Color.clear }
        }
        .onAppear {
            try? AVAudioSession.sharedInstance().setCategory(.playback)
            if player == nil { player = AVPlayer(url: url) }
        }
        .onDisappear { player?.pause() }
    }
}

// a sound: play / pause, a line to move through it, the time gone and the time left
final class AudioModel: ObservableObject {
    let player: AVPlayer
    @Published var playing = false
    @Published var time: Double = 0
    @Published var duration: Double = 0
    private var obs: Any?
    private var end: NSObjectProtocol?

    init(url: URL) {
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        player = AVPlayer(url: url)
        obs = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.25, preferredTimescale: 600), queue: .main) { [weak self] tm in
            guard let self else { return }
            let s = tm.seconds
            if s.isFinite { self.time = s }
            if let d = self.player.currentItem?.duration.seconds, d.isFinite, d > 0 { self.duration = d }
        }
        end = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: player.currentItem, queue: .main) { [weak self] _ in
            self?.playing = false
            self?.player.seek(to: .zero)
        }
    }
    deinit {
        if let obs { player.removeTimeObserver(obs) }
        if let end { NotificationCenter.default.removeObserver(end) }
        player.pause()
    }
    func toggle() {
        if playing { player.pause() } else { player.play() }
        playing.toggle()
    }
    func seek(_ s: Double) {
        time = s
        player.seek(to: CMTime(seconds: s, preferredTimescale: 600))
    }
    func stop() { player.pause(); playing = false }
}

struct AudioPlayerView: View {
    var url: URL
    var name: String
    @StateObject private var a: AudioModel

    init(url: URL, name: String) {
        self.url = url
        self.name = name
        _a = StateObject(wrappedValue: AudioModel(url: url))
    }

    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: "waveform").font(.system(size: 40, weight: .light)).foregroundStyle(DriveKind.color("audio"))
            Text(name).font(.system(size: 15, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(2).multilineTextAlignment(.center)
            Button { Glass.tap(.soft); a.toggle() } label: {
                Image(systemName: a.playing ? "pause.fill" : "play.fill").font(.system(size: 22, weight: .semibold)).foregroundStyle(.white)
                    .frame(width: 60, height: 60)
                    .background(Circle().fill(LinearGradient(colors: [Theme.redHi, Theme.red], startPoint: .top, endPoint: .bottom)))
                    .shadow(color: Theme.red.opacity(0.45), radius: 14, y: 6)
            }
            .buttonStyle(FootPress())
            .accessibilityLabel(a.playing ? "Pause" : "Play")
            VStack(spacing: 4) {
                Slider(value: Binding(get: { min(a.time, max(a.duration, 0.1)) }, set: { a.seek($0) }), in: 0...max(a.duration, 0.1))
                    .tint(Theme.redHi)
                HStack {
                    Text(clock(a.time)); Spacer(); Text("-" + clock(max(0, a.duration - a.time)))
                }
                .font(.system(size: 11, design: .monospaced)).foregroundStyle(Theme.dim)
            }
        }
        .onDisappear { a.stop() }
    }

    private func clock(_ s: Double) -> String {
        guard s.isFinite else { return "0:00" }
        let n = Int(s.rounded(.down))
        return n >= 3600 ? String(format: "%d:%02d:%02d", n / 3600, (n / 60) % 60, n % 60) : String(format: "%d:%02d", n / 60, n % 60)
    }
}

// Where the files come from (Alex, 1 Dec: the system's menu stood high by the tabs with red words): a small glass window in
// the middle of the screen, as AskDialog, two white glass pills with their sign, Cancel under them.
struct SourceDialog: View {
    var title: String
    var photos: () -> Void
    var files: () -> Void
    var cancel: () -> Void
    @State private var shown = false

    var body: some View {
        ZStack {
            Color.black.opacity(shown ? 0.45 : 0).ignoresSafeArea().onTapGesture { cancel() }
            VStack(spacing: 12) {
                Text(title).font(.system(size: 17, weight: .bold)).foregroundStyle(Theme.text).multilineTextAlignment(.center)
                    .padding(.bottom, 2)
                Button { photos() } label: { Label(t("Photos & Videos"), systemImage: "photo.on.rectangle").frame(maxWidth: .infinity) }
                    .buttonStyle(PillStyle())
                Button { files() } label: { Label(t("Files"), systemImage: "folder").frame(maxWidth: .infinity) }
                    .buttonStyle(PillStyle())
                Button { cancel() } label: { Text(t("Cancel")).font(.system(size: 15, weight: .medium)).foregroundStyle(Theme.muted).frame(maxWidth: .infinity, minHeight: 40) }
                    .buttonStyle(.plain)
            }
            .padding(20)
            .frame(maxWidth: 340)
            .background(RoundedRectangle(cornerRadius: 28, style: .continuous).fill(.ultraThinMaterial))
            .background(RoundedRectangle(cornerRadius: 28, style: .continuous).fill(Color(red: 0.1, green: 0.1, blue: 0.11).opacity(0.78)))
            .overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).stroke(Color.white.opacity(0.18), lineWidth: 1))
            .shadow(color: .black.opacity(0.45), radius: 30, y: 14)
            .padding(.horizontal, 24)
            .scaleEffect(shown || Glass.calm ? 1 : 0.7)
            .opacity(shown ? 1 : 0)
        }
        .onAppear {
            Glass.windows += 1
            withAnimation(.spring(response: 0.34, dampingFraction: 0.72)) { shown = true }
        }
        .onDisappear { Glass.windows = max(0, Glass.windows - 1) }
    }
}

// what Delete says before it does it, in one place
@MainActor
func binText(_ n: Int, live: Bool) -> String {
    let one = n == 1
    if !live { return one ? t("Take this file off your list?") : t("Take these files off your list?") }
    return one ? t("Move this file to the Bin? Its link stops. You can restore it for 30 days.") : t("Move these files to the Bin? Their links stop. You can restore them for 30 days.")
}
