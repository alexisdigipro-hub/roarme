import AVFoundation

// The iPhone check (ios.yml) runs this on the Mac: each clip cut in the middle, at its start, at its end, made smaller
// whole, and stopped half way (Alex, 24 Dec 2026: "I cut the video and it went out whole").
var bad = 0, shown = ""
let engine = RoarShrink()
func run(_ src: URL, _ from: Double?, _ to: Double?, stopAfter: Double? = nil) {
    let out = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".mp4")
    let asset = AVURLAsset(url: src), id = UUID().uuidString, sem = DispatchSemaphore(value: 0), t0 = Date()
    let want = from == nil ? CMTimeGetSeconds(asset.duration) : to! - from!
    var err: Error?
    engine.begin(id)
    engine.make(asset: asset, from: from, to: to, out: out, id: id) { e, _ in err = e; engine.end(id); sem.signal() }
    if let s = stopAfter { DispatchQueue.global().asyncAfter(deadline: .now() + s) { engine.stop(id) } }
    let late = sem.wait(timeout: .now() + 90) == .timedOut
    let made = AVURLAsset(url: out), got = CMTimeGetSeconds(made.duration)
    let took = String(format: "%.1f s", Date().timeIntervalSince(t0))
    var ok = !late
    if stopAfter != nil { ok = ok && err != nil && !FileManager.default.fileExists(atPath: out.path) }
    else { ok = ok && err == nil && abs(got - want) < 0.3 && !made.tracks(withMediaType: .video).isEmpty && made.tracks(withMediaType: .audio).count == asset.tracks(withMediaType: .audio).count }
    if !ok { bad += 1 }
    print(ok ? "ok  " : "FAIL", src.lastPathComponent, from.map { "\($0)-\(to!)" } ?? "whole", stopAfter != nil ? "stopped" : "asked \(want) got \(got)", "in", took, late ? "NEVER ENDED" : "", err?.localizedDescription ?? "", engine.firstError == shown ? "" : "(first way: \(engine.firstError))")
    shown = engine.firstError
    try? FileManager.default.removeItem(at: out)
}
for p in CommandLine.arguments.dropFirst() {
    let u = URL(fileURLWithPath: p), d = CMTimeGetSeconds(AVURLAsset(url: u).duration)
    run(u, 0, 3)
    run(u, 4.37, 9.12)
    run(u, d - 5, d)
    run(u, nil, nil)
    run(u, nil, nil, stopAfter: 0.05)
}
// what a person does in the editor, over and over on a 4K clip: opened, scrubbed, stopped at any moment and cut at once,
// closed and opened again (Alex, 24 Dec 2026: the app closed by itself)
setbuf(stdout, nil)
let big = URL(fileURLWithPath: "mobile/tests/big.mov"), bigClip = AVURLAsset(url: big), all = CMTimeGetSeconds(bigClip.duration)
for n in 0..<24 {
    let id = UUID().uuidString, id2 = UUID().uuidString, g = DispatchGroup(), tmp = FileManager.default.temporaryDirectory
    let a = tmp.appendingPathComponent(id + ".mp4"), b = tmp.appendingPathComponent(id2 + ".mp4")
    var cutErr: Error?
    g.enter(); engine.begin(id)
    engine.make(asset: bigClip, from: nil, to: nil, out: a, id: id) { _, _ in engine.end(id); g.leave() }
    g.enter()
    DispatchQueue.global().async {
        for k in 0..<(ProcessInfo.processInfo.environment["NOFRAMES"] == nil ? 6 : 0) {
            let gen = AVAssetImageGenerator(asset: bigClip); gen.maximumSize = CGSize(width: 1000, height: 1000)
            _ = try? gen.copyCGImage(at: CMTime(seconds: Double(k) * all / 6, preferredTimescale: 600), actualTime: nil)
        }
        g.leave()
    }
    Thread.sleep(forTimeInterval: Double(n) * 0.04)
    engine.stop(id)
    g.enter(); engine.begin(id2)
    engine.make(asset: bigClip, from: 2, to: 5, out: b, id: id2) { e, _ in cutErr = e; engine.end(id2); g.leave() }
    let late = g.wait(timeout: .now() + 60) == .timedOut
    let got = CMTimeGetSeconds(AVURLAsset(url: b).duration)
    if late || cutErr != nil || abs(got - 3) > 0.3 { bad += 1; print("FAIL stress", n, late, cutErr?.localizedDescription ?? "", got) }
    try? FileManager.default.removeItem(at: a); try? FileManager.default.removeItem(at: b)
}
print("stress done, bad so far", bad)
exit(bad == 0 ? 0 : 1)
