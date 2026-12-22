#if targetEnvironment(simulator)
import Foundation
import CryptoKit

// Only in the simulator's build (.github/workflows/transfer-ios.yml, mode uptest), never in the app people have:
// `-uptest <MB>` makes a file of that size out of nothing and sends it without an account; the workflow closes the app
// half way, opens it again without the argument, and compares what the link gives back with the file's fingerprint.
@MainActor
enum UploadTest {
    private static var docs: URL { FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0] }
    private static func say(_ name: String, _ text: String) { try? text.write(to: docs.appendingPathComponent(name), atomically: true, encoding: .utf8) }

    private static var notes = ""
    static func note(_ s: String) { notes += s + "\n"; say("uptest-errors.txt", notes) }

    static func start() {
        let a = ProcessInfo.processInfo.arguments
        let watch = a.contains("-upwatch")
        if let i = a.firstIndex(of: "-uptest"), i + 1 < a.count, let mb = Int(a[i + 1]) {
            do {
                let dest = try Picked.place("made up.bin")
                FileManager.default.createFile(atPath: dest.path, contents: nil)
                let h = try FileHandle(forWritingTo: dest)
                var sum = SHA256(), g = SystemRandomNumberGenerator()
                for _ in 0..<mb {
                    var words = [UInt64](repeating: 0, count: 131_072)
                    for k in words.indices { words[k] = g.next() }
                    let d = words.withUnsafeBytes { Data($0) }
                    sum.update(data: d); try h.write(contentsOf: d)
                }
                try h.close()
                say("uptest-sha.txt", sum.finalize().map { String(format: "%02x", $0) }.joined())
                let p = Picked.from(dest)
                Uploader.shared.picked = [p]
                Uploader.shared.send([p], days: 1, title: "", message: "", password: "")
            } catch { say("uptest-link.txt", "ERROR \(error.localizedDescription)") }
        } else if !watch { return }
        Task {
            while true {
                try? await Task.sleep(nanoseconds: 100_000_000)
                let u = Uploader.shared
                say("uptest-progress.txt", "\(u.sentBytes) / \(u.totalBytes) busy \(u.busy) left \(u.left)")
                if let l = u.link { say("uptest-link.txt", l); return }
                if !u.busy && !u.errors.isEmpty { say("uptest-link.txt", "ERROR " + u.errors.joined(separator: " ")); return }
            }
        }
    }
}
#endif
