import SwiftUI

// what the finder is set to; kept on the phone
struct Setup: Codable, Equatable {
    var camera = "alexa35"
    var mode = "4.6K 3:2 Open Gate"
    var customW = 36.0
    var customH = 24.0
    var lensSet = "common"
    var myLenses: [Double] = [18, 25, 35, 50, 85]
    var focal = 35.0
    var squeeze = 1.0
    var extender = 1.0
    var ratio = 2.39
    var vertical = false
    var thirds = false
    var cross = true
    var safe = false
    var shade = 0.6
    var toPhotos = false
    var factors: [String: Double] = [:]
}

final class Finder: ObservableObject {
    @Published var s: Setup { didSet { if s != oldValue { save() } } }

    init() {
        s = UserDefaults.standard.data(forKey: "setup").flatMap { try? JSONDecoder().decode(Setup.self, from: $0) } ?? Setup()
    }
    private func save() { if let d = try? JSONEncoder().encode(s) { UserDefaults.standard.set(d, forKey: "setup") } }

    var camera: CineCamera? { Gear.cameras.first { $0.id == s.camera } }
    var sensor: Extent {
        guard let c = camera else { return Extent(w: s.customW, h: s.customH) }
        let m = c.modes.first { $0.name == s.mode } ?? c.modes[0]
        return Extent(w: m.w, h: m.h)
    }
    var cameraName: String { camera?.name ?? L("My Camera", "Δική μου") }
    var modeName: String {
        guard let c = camera else { return "\(mm(s.customW)) × \(mm(s.customH)) mm" }
        return (c.modes.first { $0.name == s.mode } ?? c.modes[0]).name
    }
    var focals: [Double] {
        s.lensSet == Gear.myLenses ? s.myLenses.sorted() : (Gear.lensSets.first { $0.id == s.lensSet } ?? Gear.lensSets[0]).focals
    }
    var lensSetName: String {
        s.lensSet == Gear.myLenses ? L("My Lenses", "Οι φακοί μου") : (Gear.lensSets.first { $0.id == s.lensSet } ?? Gear.lensSets[0]).name
    }
    // everything the sensor sees, and the frame drawn in it
    var target: Extent { Optics.target(sensor: sensor, focal: s.focal, squeeze: s.squeeze, extender: s.extender, vertical: s.vertical) }
    var frame: Extent { s.ratio == 0 ? target : Optics.inside(s.ratio, of: target) }
    var ratioName: String { Gear.ratios.first { abs($0.value - s.ratio) < 0.001 }.map { $0.value == 0 ? L("Sensor", "Αισθητήρας") : $0.name } ?? mm(s.ratio) }

    var lensLine: String {
        var t = "\(mm(s.focal)) mm"
        if s.squeeze != 1 { t += " · \(mm(s.squeeze))x " + L("ana", "ανα") }
        if s.extender != 1 { t += " · ×\(mm(s.extender))" }
        return t
    }
    func use(set id: String) {
        s.lensSet = id
        if let n = focals.min(by: { abs($0 - s.focal) < abs($1 - s.focal) }) { s.focal = n }
    }
}

// MARK: the shots

struct Shot: Codable, Identifiable, Equatable {
    var id = UUID().uuidString
    var project: String
    var date = Date()
    var title = ""
    var note = ""
    var camera: String
    var mode: String
    var lens: String
    var ratio: String
    var sensorView: Extent
    var frameView: Extent
    var tilt: Double?
    var degrees: Double { Optics.degrees(frameView.w) }
}
struct Project: Codable, Identifiable, Equatable {
    var id = UUID().uuidString
    var name: String
}
private struct Book: Codable {
    var projects: [Project]
    var current: String
    var shots: [Shot]
}

final class Shots: ObservableObject {
    @Published private(set) var projects: [Project]
    @Published private(set) var all: [Shot]
    @Published var current: String { didSet { save() } }
    private let dir: URL
    private let thumbs = NSCache<NSString, UIImage>()

    init() {
        dir = URL.applicationSupportDirectory.appending(path: "Shots", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let file = dir.appending(path: "book.json")
        if let d = try? Data(contentsOf: file), let b = try? JSONDecoder().decode(Book.self, from: d), let first = b.projects.first {
            projects = b.projects
            all = b.shots
            current = b.projects.contains { $0.id == b.current } ? b.current : first.id
        } else {
            // a book that cannot be read is put aside, never written over
            if FileManager.default.fileExists(atPath: file.path) {
                try? FileManager.default.moveItem(at: file, to: dir.appending(path: "book-\(Int(Date().timeIntervalSince1970)).json"))
            }
            let p = Project(name: L("My Project", "Το project μου"))
            projects = [p]; all = []; current = p.id
        }
    }
    private func save() {
        if let d = try? JSONEncoder().encode(Book(projects: projects, current: current, shots: all)) {
            try? d.write(to: dir.appending(path: "book.json"), options: .atomic)
        }
    }
    var project: Project { projects.first { $0.id == current } ?? projects[0] }
    var here: [Shot] { all.filter { $0.project == current }.sorted { $0.date < $1.date } }

    func add(project name: String) {
        let n = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !n.isEmpty else { return }
        let p = Project(name: n)
        projects.append(p)
        current = p.id
    }
    func rename(_ name: String) {
        let n = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !n.isEmpty, let i = projects.firstIndex(where: { $0.id == current }) else { return }
        projects[i].name = n
        save()
    }
    func removeProject() {
        for s in here { try? FileManager.default.removeItem(at: file(s)) }
        all.removeAll { $0.project == current }
        projects.removeAll { $0.id == current }
        if projects.isEmpty { projects = [Project(name: L("My Project", "Το project μου"))] }
        current = projects[0].id
    }

    func file(_ s: Shot) -> URL { dir.appending(path: s.id + ".jpg") }
    func picture(_ s: Shot) -> UIImage? { UIImage(contentsOfFile: file(s).path) }
    func thumb(_ s: Shot) -> UIImage? {
        if let t = thumbs.object(forKey: s.id as NSString) { return t }
        guard let i = picture(s) else { return nil }
        let k = 500 / max(i.size.width, i.size.height)
        let t = i.preparingThumbnail(of: CGSize(width: i.size.width * k, height: i.size.height * k))
        if let t { thumbs.setObject(t, forKey: s.id as NSString) }
        return t
    }
    // false if the picture could not be written: then nothing is listed
    func add(_ s: Shot, _ clean: UIImage) -> Bool {
        guard let d = clean.jpegData(compressionQuality: 0.9), (try? d.write(to: file(s), options: .atomic)) != nil else { return false }
        all.append(s)
        save()
        return true
    }
    func update(_ s: Shot) { if let i = all.firstIndex(where: { $0.id == s.id }), all[i] != s { all[i] = s; save() } }
    func remove(_ s: Shot) {
        all.removeAll { $0.id == s.id }
        try? FileManager.default.removeItem(at: file(s))
        save()
    }
}
