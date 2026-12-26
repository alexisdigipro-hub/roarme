import Foundation
import UIKit

// The one way files go up, for Send and MyDrive alike (Alex, 22 Dec 2026): each file in 16 MB pieces through a
// background URLSession, so iOS itself carries them with the phone locked, another app in front or RoarTransfer closed.
// What is on its way (the job) is written to disk after every piece; when the app is opened, or woken by iOS, it goes
// on from there. The picked copies live in Application Support/Outbox and go only once their file is up, so a retry
// always has them.

struct UpFile: Codable, Identifiable {
    var id: String              // the folder of the copy in the Outbox
    var name: String
    var size: Int64
    var type: String
    var key: String?
    var uploadId: String?
    var part: Int64?            // the piece the server asks for (bigger for a file over 128 GB); nil: UploadEngine.part
    var etags: [Int: String] = [:]
    var token: String?
    var filed = false           // MyDrive: its own link and its folder are made
    var error: String?
    var restarts = 0
    var asks = 0                // refusals of the server in a row

    var parts: Int { max(1, Int((size + piece - 1) / piece)) }
    var piece: Int64 { max(1, part ?? UploadEngine.part) }
    func length(_ n: Int) -> Int64 { min(piece, size - Int64(n - 1) * piece) }
    var url: URL { UploadEngine.outbox.appendingPathComponent(id, isDirectory: true).appendingPathComponent(name) }
    var open: Bool { token == nil && error == nil }
    var picked: Picked { Picked(url: url, name: name, size: size, type: type) }
}

struct UpJob: Codable {
    var id = UUID().uuidString
    var drive: Bool             // MyDrive's Upload, else Send
    var owner: String?          // the account that started it (nil: without an account)
    var files: [UpFile]
    var days: Int
    var title = ""
    var message = ""
    var password = ""
    var recipients: [String] = []
    var notify = true
    var payLock = false
    var folder: String?
    var cover: String?
    var bundleTried = false
    // Send, finished while nobody was looking: kept until the app is opened
    var link: String?
    var mailed = 0
    var ended = false
}

// what each piece has sent so far, told by URLSession on its own queue
final class UpMeter: @unchecked Sendable {
    private let lock = NSLock()
    private var sent: [String: Int64] = [:]
    func set(_ k: String, _ v: Int64) { lock.lock(); sent[k] = v; lock.unlock() }
    func drop(_ k: String) { lock.lock(); sent[k] = nil; lock.unlock() }
    func clear() { lock.lock(); sent = [:]; lock.unlock() }
    func get(_ k: String) -> Int64 { lock.lock(); defer { lock.unlock() }; return sent[k] ?? 0 }
}

@MainActor
final class UploadEngine: NSObject {
    static let shared = UploadEngine()
    nonisolated static let part: Int64 = 16 * 1024 * 1024
    nonisolated static let sessionId = "com.themadlions.roartransfer.uploads"

    private(set) var job: UpJob?
    var active: Bool { job.map { !$0.ended } ?? false }
    var backgroundDone: (() -> Void)?

    nonisolated let meter = UpMeter()
    private var live: Set<String> = []          // pieces iOS is sending now: "<file>|<part>"
    private var urls: [String: String] = [:]    // signed addresses not used yet
    private var tries: [String: Int] = [:]
    private var pumping = false
    private var again = false
    private var ready = false                   // the session's own tasks are known
    private var restUntil = Date.distantPast
    private var fails = 0
    private var eventsDone = false
    private var ticker: Timer?
    private var points: [(t: Date, b: Int64)] = []

    private lazy var session: URLSession = {
        let c = URLSessionConfiguration.background(withIdentifier: UploadEngine.sessionId)
        c.isDiscretionary = false
        c.sessionSendsLaunchEvents = true
        c.allowsCellularAccess = true
        c.httpMaximumConnectionsPerHost = 3
        return URLSession(configuration: c, delegate: self, delegateQueue: nil)
    }()

    // ---- where things are kept ----
    nonisolated private static var home: URL {
        var d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Sending", isDirectory: true)
        if !FileManager.default.fileExists(atPath: d.path) {
            // readable while the phone is locked (after its first unlock), and never in the iCloud backup
            try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
            var v = URLResourceValues(); v.isExcludedFromBackup = true
            try? d.setResourceValues(v)
        }
        return d
    }
    nonisolated static var outbox: URL { home.appendingPathComponent("Outbox", isDirectory: true) }
    nonisolated private static var pieces: URL { home.appendingPathComponent("Pieces", isDirectory: true) }
    nonisolated private static var jobFile: URL { home.appendingPathComponent("job.json") }
    nonisolated private static func piece(_ k: String) -> URL { pieces.appendingPathComponent(k.replacingOccurrences(of: "|", with: "-")) }

    private func save() {
        guard let j = job, let d = try? JSONEncoder().encode(j) else { return }
        try? d.write(to: UploadEngine.jobFile, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
    private func forget() {
        job = nil; live = []; urls = [:]; tries = [:]; fails = 0; restUntil = .distantPast; points = []
        meter.clear()
        try? FileManager.default.removeItem(at: UploadEngine.jobFile)
        try? FileManager.default.removeItem(at: UploadEngine.pieces)
        ticker?.invalidate(); ticker = nil
    }

    // ---- at launch (also when iOS starts the app in the background): what was on its way goes on ----
    func restore() {
        let fm = FileManager.default
        if fm.fileExists(atPath: UploadEngine.jobFile.path) {
            // not readable yet (before the phone's first unlock): nothing is touched, the next launch reads it
            guard let d = try? Data(contentsOf: UploadEngine.jobFile) else { ready = true; return }
            job = try? JSONDecoder().decode(UpJob.self, from: d)
        }
        // copies no job needs any more (picked and never sent, before the app was closed)
        let used = Set((job?.files ?? []).map { $0.id })
        for u in (try? fm.contentsOfDirectory(at: UploadEngine.outbox, includingPropertiesForKeys: nil)) ?? [] where !used.contains(u.lastPathComponent) { try? fm.removeItem(at: u) }
        try? fm.removeItem(at: fm.temporaryDirectory.appendingPathComponent("send", isDirectory: true))   // where builds before 1.0.2 kept them
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            Task { @MainActor in UploadEngine.shared.cameToFront() }
        }
        NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in
            Task { @MainActor in
                // a little time to hand iOS as much as it can take
                if UploadEngine.shared.active { UIApplicationBackground.begin(); UploadEngine.shared.pump() }
            }
        }
        guard let j = job else { ready = true; sweepTasks(); return }
        if j.ended { ready = true; return }
        if j.drive { DriveUploader.shared.resume(j) } else { Uploader.shared.resume(j) }
        session.getAllTasks { all in
            let keys = all.filter { $0.state == .running || $0.state == .suspended }.compactMap { UploadEngine.parse($0.taskDescription) }.filter { $0.job == j.id }.map { $0.key }
            Task { @MainActor in
                self.live.formUnion(keys)
                self.ready = true
                self.startTicker()
                self.pump()
            }
        }
    }

    // tasks of a job that is gone (stopped, or finished while the app was closed)
    private func sweepTasks() {
        session.getAllTasks { all in for t in all { t.cancel() } }
    }

    func attach() { _ = session }

    private func cameToFront() {
        restUntil = .distantPast; points = []
        if let j = job, j.ended {
            // it finished while the app was closed: its link is shown now
            Uploader.shared.finished(link: j.link, mailed: j.mailed, files: j.files)
            forget()
            return
        }
        if active { startTicker(); pump() }
    }

    // ---- start and stop ----
    func start(_ j: UpJob) {
        guard !active else { return }
        forget()
        try? FileManager.default.createDirectory(at: UploadEngine.pieces, withIntermediateDirectories: true)
        job = j; save()
        startTicker()
        if j.password.isEmpty && !j.drive {
            // the link's preview picture for chats, made while the files go up
            let files = j.files.map { $0.picked }, id = j.id
            Task {
                let c = await Task.detached(priority: .utility) { await Uploader.cover(files) }.value
                if self.job?.id == id { self.job?.cover = c ?? ""; self.save() }
            }
        }
        pump()
    }

    func stop() {
        guard let j = job, !j.ended else { return }
        forget()
        session.getAllTasks { all in for t in all { t.cancel() } }
        if j.drive { DriveUploader.shared.finished(files: j.files, stopped: true) } else { Uploader.shared.stopped() }
        letGo(j)
    }

    // what went up of a file that will not finish is taken off the storage
    private func letGo(_ j: UpJob) {
        Task {
            for f in j.files where f.token == nil {
                if let k = f.key, let u = f.uploadId { _ = try? await API.bridge(["action": "abort", "key": k, "uploadId": u], as: [String: Bool].self) }
            }
        }
    }

    // ---- the engine: one step at a time; asked again while it works, it takes one more ----
    func pump() {
        guard ready, active else { idle(); return }
        if pumping { again = true; return }
        pumping = true
        if !inFront { UIApplicationBackground.begin() }
        Task {
            repeat { again = false; await step() } while again && active
            pumping = false
            idle()
        }
    }

    private func idle() {
        guard !pumping, ready else { return }
        UIApplicationBackground.end()
        if eventsDone { eventsDone = false; backgroundDone?(); backgroundDone = nil }
    }

    private func pumpLater(_ s: Double) {
        Task { try? await Task.sleep(nanoseconds: UInt64(s * 1_000_000_000)); self.pump() }
    }
    private var inFront: Bool { UIApplication.shared.applicationState != .background }

    // In front six pieces wait their turn. Out of sight iOS wakes the app only when all it was given is done, so it gets
    // as many as the phone's free space allows, up to 50 (800 MB)
    private var room: Int {
        if inFront { return 6 }
        let v = try? UploadEngine.outbox.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
        let free = v?.volumeAvailableCapacityForImportantUsage ?? 0
        return min(50, max(3, Int((free - 700_000_000) / (job?.files.map { $0.piece }.max() ?? UploadEngine.part))))
    }

    private func file(_ id: String) -> UpFile? { job?.files.first { $0.id == id } }
    private func edit(_ id: String, _ f: (inout UpFile) -> Void) {
        guard let i = job?.files.firstIndex(where: { $0.id == id }) else { return }
        f(&job!.files[i])
    }

    private func step() async {
        guard let j = job, !j.ended else { return }
        if let o = j.owner, o != Session.shared.userId {
            for f in j.files where f.token == nil { edit(f.id) { $0.error = "You signed out. Sign in and send it again." } }
            session.getAllTasks { all in for t in all { t.cancel() } }
            live = []
            await finish()
            return
        }
        if inFront && Date() < restUntil { pumpLater(max(0.5, restUntil.timeIntervalSinceNow)); return }

        // 1. files with all their pieces up: closed, four at a time
        let whole = j.files.filter { $0.open && $0.key != nil && $0.etags.count >= $0.parts }.map { $0.id }
        var i = 0
        while i < whole.count {
            let few = Array(whole[i..<min(i + 4, whole.count)])
            i += 4
            await withTaskGroup(of: Void.self) { g in for id in few { g.addTask { await self.close(id, of: j.id) } } }
            guard job?.id == j.id else { return }
            if Date() < restUntil && inFront { again = true; return }
        }

        // 2. MyDrive: each file its own link, in the folder it was dropped in
        if j.drive {
            for f in job!.files where f.token != nil && !f.filed {
                await file(f, of: j)
                guard job?.id == j.id else { return }
            }
        }

        // 3. more pieces given to iOS
        for id in j.files.map({ $0.id }) {
            guard job?.id == j.id else { return }
            guard live.count < room else { break }
            guard let f0 = file(id), f0.open else { continue }
            if f0.key == nil {
                do {
                    let made = try await API.bridge(["action": "create", "name": f0.name, "size": f0.size, "type": f0.type, "days": j.days], as: Upload.self)
                    guard job?.id == j.id else {
                        _ = try? await API.bridge(["action": "abort", "key": made.key, "uploadId": made.uploadId], as: [String: Bool].self)
                        return
                    }
                    edit(id) { $0.key = made.key; $0.uploadId = made.uploadId; $0.part = made.part; $0.etags = [:]; $0.asks = 0 }
                    save()
                } catch {
                    guard job?.id == j.id else { return }
                    if refused(error, id) { continue } else { return }
                }
            }
            guard let f = file(id), let key = f.key, let up = f.uploadId else { continue }
            let next = (1...f.parts).filter { f.etags[$0] == nil && !live.contains("\(id)|\($0)") }.prefix(max(0, room - live.count))
            if next.isEmpty { continue }
            let want = next.filter { urls["\(id)|\($0)"] == nil }
            if !want.isEmpty {
                do {
                    let got = try await API.bridge(["action": "sign", "key": key, "uploadId": up, "parts": Array(want)], as: Signed.self)
                    guard job?.id == j.id else { return }
                    for (k, v) in got.urls { urls["\(id)|\(k)"] = v }
                    edit(id) { $0.asks = 0 }
                } catch {
                    guard job?.id == j.id else { return }
                    if refused(error, id) { continue } else { return }
                }
            }
            for n in next {
                let k = "\(id)|\(n)"
                guard let s = urls[k], let u = URL(string: s) else { edit(id) { $0.error = "Could not sign the upload." }; break }
                let src = f.url, from = Int64(n - 1) * f.piece, len = f.length(n)
                do {
                    try await Task.detached(priority: .userInitiated) { try UploadEngine.cut(src, from: from, length: len, to: UploadEngine.piece(k)) }.value
                } catch {
                    guard job?.id == j.id else { return }
                    // no room on the phone for another piece: the ones on their way free some as they end
                    if live.isEmpty { edit(id) { $0.error = "Could not read the file. Check that the phone has free space." } }
                    break
                }
                guard job?.id == j.id, file(id)?.open == true, !live.contains(k) else { return }
                var r = URLRequest(url: u); r.httpMethod = "PUT"
                let t = session.uploadTask(with: r, fromFile: UploadEngine.piece(k))
                t.taskDescription = j.id + "|" + k
                t.countOfBytesClientExpectsToSend = len
                urls[k] = nil          // an address is used once; a retry asks for a new one (they last an hour)
                live.insert(k)
                t.resume()
            }
        }

        // 4. nothing left on its way
        guard let now = job, now.id == j.id else { return }
        if now.files.allSatisfy({ !$0.open && (!now.drive || $0.filed || $0.token == nil) }) { await finish() }
        else if live.isEmpty && Date() >= restUntil { again = now.files.contains { $0.open && $0.key != nil && $0.etags.count >= $0.parts } }
    }

    nonisolated private static func cut(_ src: URL, from: Int64, length: Int64, to dest: URL) throws {
        try FileManager.default.createDirectory(at: pieces, withIntermediateDirectories: true)
        let h = try FileHandle(forReadingFrom: src)
        defer { try? h.close() }
        try h.seek(toOffset: UInt64(from))
        let d = try h.read(upToCount: Int(length)) ?? Data()
        guard Int64(d.count) == length else { throw APIError(message: "Could not read the file.") }
        try d.write(to: dest, options: [.completeFileProtectionUntilFirstUserAuthentication])
    }

    // An answer that did not come: true when this file is let go (its error said), false when all waits a little
    private func refused(_ error: Error, _ id: String) -> Bool {
        if let e = error as? APIError {
            if e.limit || e.daily {
                // the day's limit: this file and the ones after it cannot go today
                for f in job?.files ?? [] where f.open && f.etags.isEmpty { edit(f.id) { $0.error = e.message } }
                edit(id) { $0.error = e.message }
                save(); return true
            }
            let n = (file(id)?.asks ?? 0) + 1
            edit(id) { $0.asks = n }
            if !e.offline && (e.code < 500 || n > 6) { edit(id) { $0.error = e.message }; save(); return true }
        }
        fails += 1
        let s = min(30, pow(2, Double(min(fails, 5))))
        restUntil = Date().addingTimeInterval(s)
        pumpLater(s)
        return false
    }

    private func close(_ id: String, of jid: String) async {
        guard let j = job, j.id == jid, let f = file(id), let key = f.key, let up = f.uploadId else { return }
        let parts = f.etags.keys.sorted().map { ["n": $0, "etag": f.etags[$0]!] as [String: Any] }
        do {
            let fin = try await API.bridge(["action": "complete", "key": key, "uploadId": up, "parts": parts, "name": f.name, "size": f.size, "type": f.type, "days": j.days], as: Completed.self)
            guard job?.id == jid else { return }
            fails = 0
            edit(id) { $0.token = fin.token }
            save()
        } catch {
            guard job?.id == jid else { return }
            // closed before, and the answer never came (the phone was locked at that moment): its link is there already
            if error.localizedDescription.contains("NoSuchUpload"), let mine = try? await API.myTransfers(),
               let t0 = mine.first(where: { $0.path == key && $0.live })?.token {
                guard job?.id == jid else { return }
                fails = 0
                edit(id) { $0.token = t0 }
                save()
                return
            }
            guard job?.id == jid else { return }
            _ = refused(error, id)
        }
    }

    private func file(_ f: UpFile, of j: UpJob) async {
        guard let tok = f.token else { return }
        // its own link, as one upload (the website's bundle of one), with its preview picture
        var body: [String: Any] = ["action": "bundle", "tokens": [tok], "title": "", "message": "", "recipients": [String](), "notify": j.notify, "payLock": false]
        let pick = [f.picked]
        if let c = await Task.detached(priority: .utility, operation: { await Uploader.cover(pick) }).value { body["cover"] = c }
        _ = try? await API.bridge(body, as: Bundled.self)
        if let folder = j.folder { try? await DriveStore.shared.put(tok, folder); DriveStore.shared.of[tok] = folder }
        guard job?.id == j.id else { return }
        edit(f.id) { $0.filed = true }
        save()
    }

    // everything is up (or let go): the one link of a Send, then whoever started it is told
    private func finish() async {
        guard let j = job else { return }
        if j.files.contains(where: { $0.error != nil }) {
            sweepTasks()
            if !j.bundleTried { letGo(j) }
        }
        if j.drive {
            forget()
            DriveUploader.shared.finished(files: j.files, stopped: false)
            return
        }
        let tokens = j.files.compactMap { $0.token }
        var link: String?, mailed = 0
        if !tokens.isEmpty {
            do {
                // asked before and the answer never came: the link may be there already (never a second email)
                if j.bundleTried, let b = try await UploadEngine.madeAlready(tokens) { link = Config.page + b; mailed = j.recipients.count }
                else {
                    var cover = j.cover
                    if cover == nil && j.password.isEmpty {
                        let files = j.files.map { $0.picked }
                        cover = await Task.detached(priority: .utility) { await Uploader.cover(files) }.value
                    }
                    var body: [String: Any] = ["action": "bundle", "tokens": tokens, "title": j.title, "message": j.message, "recipients": j.recipients, "notify": j.notify, "payLock": j.payLock]
                    if j.password.isEmpty { if let c = cover, !c.isEmpty { body["cover"] = c } } else { body["password"] = j.password }
                    guard job?.id == j.id else { return }
                    job?.bundleTried = true; save()
                    let b = try await API.bridge(body, as: Bundled.self)
                    link = Config.page + b.token
                    mailed = b.mailed ?? 0
                    // Locked until paid, ticked when sending: locked at once, as the website does when the bundle did not
                    if j.payLock && b.payLock != true { _ = try? await API.pro(["action": "edit", "token": tokens[0], "payLock": true], as: EditReply.self) }
                }
            } catch {
                guard job?.id == j.id else { return }
                let e = error as? APIError
                fails += 1
                if e == nil || e!.offline || (e!.code >= 500 && fails < 6) {
                    // no answer: asked again in a moment, or when the app is next in front
                    let s = min(30, pow(2, Double(min(fails, 5))))
                    restUntil = Date().addingTimeInterval(s)
                    pumpLater(s)
                    return
                }
                // refused: a single file still has its own link. With a password, Locked until paid or people to email it
                // is not what was asked, so it is said instead
                if tokens.count == 1 && j.password.isEmpty && !j.payLock && j.recipients.isEmpty { link = Config.page + tokens[0] }
                else { for f in j.files where f.token != nil { edit(f.id) { $0.token = nil; $0.error = e!.message } } }
            }
        }
        guard var done = job, done.id == j.id else { return }
        done.link = link; done.mailed = mailed; done.ended = true
        Notify.done(link, mailed: mailed)
        if inFront {
            forget()
            Uploader.shared.finished(link: link, mailed: mailed, files: done.files)
        } else {
            // kept on disk until the app is opened, so the link is there even if iOS closes the app meanwhile
            job = done; save()
            ticker?.invalidate(); ticker = nil
        }
    }

    nonisolated private static func madeAlready(_ tokens: [String]) async throws -> String? {
        guard await Session.shared.signedIn else { return nil }
        let d = try await API.rest("rpc/roar_my_bundles", method: "POST", body: [String: Any]())
        let all = try JSONDecoder().decode([API.MyBundle].self, from: d)
        return all.first { Set($0.tokens ?? []) == Set(tokens) }?.token
    }

    // ---- how far it is ----
    private func startTicker() {
        guard ticker == nil else { return }
        let t = Timer(timeInterval: 0.5, repeats: true) { _ in Task { @MainActor in UploadEngine.shared.tick() } }
        RunLoop.main.add(t, forMode: .common)
        ticker = t
        tick()
    }

    private func tick() {
        guard let j = job, !j.ended else { return }
        var done: Int64 = 0, total: Int64 = 0
        for f in j.files {
            total += f.size
            if !f.open { done += f.size; continue }
            var d: Int64 = 0
            for n in f.etags.keys { d += f.length(n) }
            for k in live where k.hasPrefix(f.id + "|") {
                if let n = Int(k.dropFirst(f.id.count + 1)), f.etags[n] == nil { d += min(meter.get(k), f.length(n)) }
            }
            done += min(d, f.size)
        }
        let at = j.files.firstIndex { $0.open } ?? max(0, j.files.count - 1)
        let left = timeLeft(done, total)
        if j.drive { DriveUploader.shared.progress(done: done, total: total, at: at, name: j.files[at].name, left: left) }
        else { Uploader.shared.progress(done: done, total: total, name: j.files[at].name, left: left) }
    }

    // "12 MB/s · 3 min 20 sec left", from the last ten seconds, as the website
    private func timeLeft(_ done: Int64, _ total: Int64) -> String {
        let now = Date()
        if let l = points.last, now.timeIntervalSince(l.t) > 5 || done < l.b { points = [] }
        points.append((now, done))
        while points.count > 2, now.timeIntervalSince(points[0].t) > 10 { points.removeFirst() }
        if done >= total { return "" }
        let dt = now.timeIntervalSince(points[0].t), db = Double(done - points[0].b)
        guard dt >= 3, db > 0 else { return dt >= 9 ? t("Waiting for the connection…") : t("Working out the time left…") }
        let speed = db / dt
        return sizeText(Int64(speed)) + "/s · " + UploadEngine.words(Double(total - done) / speed) + " " + t("left")
    }
    nonisolated static func words(_ sec: Double) -> String {
        if sec < 60 { return "\(max(5, Int((sec / 5).rounded()) * 5)) sec" }
        if sec < 3600 {
            var m = Int(sec / 60), s = sec < 600 ? Int((sec.truncatingRemainder(dividingBy: 60) / 10).rounded()) * 10 : 0
            if s == 60 { m += 1; s = 0 }
            return s > 0 ? "\(m) min \(s) sec" : "\(m) min"
        }
        let h = Int(min(sec, 3_600_000) / 3600), m = Int(sec.truncatingRemainder(dividingBy: 3600) / 300) * 5
        return m > 0 ? "\(h) h \(m) min" : "\(h) h"
    }

    // ---- what iOS says of each piece ----
    nonisolated static func parse(_ s: String?) -> (job: String, file: String, part: Int, key: String)? {
        let p = (s ?? "").split(separator: "|").map(String.init)
        guard p.count == 3, let n = Int(p[2]) else { return nil }
        return (p[0], p[1], n, p[1] + "|" + p[2])
    }

    private func ended(_ d: (job: String, file: String, part: Int, key: String), status: Int, etag: String, error: Error?) {
        guard let j = job, j.id == d.job, !j.ended else { return }
        live.remove(d.key); meter.drop(d.key)
        #if targetEnvironment(simulator)
        if error != nil || !(200..<300).contains(status) { UploadTest.note("\(d.key) status \(status) \(String(describing: error))") }
        #endif
        try? FileManager.default.removeItem(at: UploadEngine.piece(d.key))
        guard let f = file(d.file), f.open, f.etags[d.part] == nil else { pump(); return }
        if error == nil && (200..<300).contains(status) && !etag.isEmpty {
            fails = 0; tries[d.key] = nil
            edit(d.file) { $0.etags[d.part] = etag }
            save()
        } else if (error as NSError?)?.code == NSURLErrorCancelled || status == 403 || status == 401 {
            // iOS let it go (the app was closed from the switcher), or its address ran out: a new one, not counted
            let n = (tries[d.key + "!"] ?? 0) + 1
            tries[d.key + "!"] = n
            if n > 40 { edit(d.file) { $0.error = "The upload was refused. Try again." }; save() }
        } else if status == 404 {
            // the storage let the unfinished file go (after a day): from its beginning, twice at most
            if f.restarts < 2 { edit(d.file) { $0.key = nil; $0.uploadId = nil; $0.etags = [:]; $0.restarts += 1 } }
            else { edit(d.file) { $0.error = "The upload could not finish. Try again." } }
            save()
        } else {
            let n = (tries[d.key] ?? 0) + 1
            tries[d.key] = n
            if n > 8 { edit(d.file) { $0.error = error?.localizedDescription ?? "Upload failed (\(status))" }; save() }
            else { fails += 1; restUntil = Date().addingTimeInterval(min(30, pow(2, Double(n)))) }
        }
        pump()
    }
}

extension UploadEngine: URLSessionTaskDelegate, URLSessionDataDelegate {
    nonisolated func urlSession(_ session: URLSession, task: URLSessionTask, didSendBodyData bytesSent: Int64, totalBytesSent: Int64, totalBytesExpectedToSend: Int64) {
        if let d = UploadEngine.parse(task.taskDescription) { meter.set(d.key, totalBytesSent) }
    }

    nonisolated func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let d = UploadEngine.parse(task.taskDescription) else { return }
        let h = task.response as? HTTPURLResponse
        let status = h?.statusCode ?? 0, tag = h?.value(forHTTPHeaderField: "ETag") ?? ""
        DispatchQueue.main.async { MainActor.assumeIsolated { UploadEngine.shared.ended(d, status: status, etag: tag, error: error) } }
    }

    // iOS has told everything it had to tell: the app says when it is done with it (after its next step)
    nonisolated func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        DispatchQueue.main.async { MainActor.assumeIsolated {
            UploadEngine.shared.eventsDone = true
            UploadEngine.shared.pump()
        } }
    }
}
