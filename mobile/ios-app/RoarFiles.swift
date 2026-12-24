// The Files app straight away for sound (Alex, 5 Dec 2026: the attach sheet's Audio offered Photo Library and Take
// Video, since the web view's own file picker shows them for any audio input). RoarFiles.pick { kind: 'audio',
// multiple } opens the document picker for sound files only and answers { paths: [...] } (copies in the app's
// temporary folder, read by the page through convertFileSrc), { cancelled: true } when closed.
import UIKit
import UniformTypeIdentifiers
import AVFoundation
import Photos
import Capacitor

@objc(RoarFilesPlugin)
public class RoarFilesPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "RoarFilesPlugin"
    public let jsName = "RoarFiles"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "compress", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "progress", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "frames", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "drop", returnType: CAPPluginReturnPromise),
    ]
    private let engine = RoarShrink()

    @objc func progress(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        call.resolve(["p": engine.share(id)])
    }

    @objc func stop(_ call: CAPPluginCall) {
        engine.stop(call.getString("id") ?? "")
        call.resolve()
    }

    /* Stills of a library video straight from the phone (Alex, 24 Dec 2026: "it is slow to open the video to cut it"):
       the editor opens at once on these while the lighter copy is still being made. { identifier, times: [s], max, exact }
       or count for that many spread over the clip. Answers { dur, frames: [base64 JPEG or ""] }. */
    private let frameQ = DispatchQueue(label: "roar-frames", qos: .userInitiated)
    private var lastClip: (String, AVAsset)?   // only touched on frameQ
    @objc func frames(_ call: CAPPluginCall) {
        guard let ident = call.getString("identifier"), !ident.isEmpty else { call.reject("no identifier"); return }
        let max = call.getInt("max") ?? 300, count = call.getInt("count") ?? 0, exact = call.getBool("exact") ?? false
        let asked = (call.getArray("times") ?? []).compactMap { ($0 as? NSNumber)?.doubleValue }
        let run: (AVAsset) -> Void = { asset in
            let dur = CMTimeGetSeconds(asset.duration)
            let times = count > 0 ? (0..<count).map { (Double($0) + 0.5) / Double(count) * dur } : asked
            let gen = AVAssetImageGenerator(asset: asset)
            gen.appliesPreferredTrackTransform = true
            gen.maximumSize = CGSize(width: max, height: max)
            // a scrub shows the very moment (a tenth of a second); the strip takes the nearest whole frame, much quicker
            let tol = exact ? CMTime(value: 1, timescale: 10) : CMTime.positiveInfinity
            gen.requestedTimeToleranceBefore = tol
            gen.requestedTimeToleranceAfter = tol
            let out: [String] = times.map { t in
                let at = CMTime(seconds: Swift.max(0, min(t, dur - 0.05)), preferredTimescale: 600)
                guard let cg = try? gen.copyCGImage(at: at, actualTime: nil) else { return "" }
                return UIImage(cgImage: cg).jpegData(compressionQuality: 0.75)?.base64EncodedString() ?? ""
            }
            call.resolve(["dur": dur, "frames": out])
        }
        frameQ.async {
            if let c = self.lastClip, c.0 == ident { run(c.1); return }
            guard let ph = PHAsset.fetchAssets(withLocalIdentifiers: [ident], options: nil).firstObject else { call.reject("video not found"); return }
            let o = PHVideoRequestOptions()
            o.isNetworkAccessAllowed = true
            o.deliveryMode = .automatic
            o.version = .current
            PHImageManager.default().requestAVAsset(forVideo: ph, options: o) { av, _, _ in
                guard let av = av else { call.reject("video not readable"); return }
                self.frameQ.async { self.lastClip = (ident, av); run(av) }
            }
        }
    }

    /* A video made smaller by the phone itself: H.264 at most 1280 on its long side at about 2.5 Mbit/s (less for a
       long clip, so it still fits the chat's 100 MB) with AAC sound, read and written by the hardware (AVAssetReader /
       Writer), so a long clip takes seconds, not its whole length. Takes { path } (a file) or { identifier } (a video of
       the photo library, read where it lies: no copy is made and nothing goes through the page; Alex, 6 Dec 2026:
       "why is it slow, the others are much faster"). With { from, to } in seconds only that part of it (Alex, 24 Dec 2026).
       Falls back to Apple's 720p export. Answers { path, size, poster, trimmed, seconds }. */
    @objc func compress(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? UUID().uuidString
        let tmp = FileManager.default.temporaryDirectory
        let out = tmp.appendingPathComponent("roar-shrink-" + UUID().uuidString + ".mp4")
        let still = tmp.appendingPathComponent("roar-shrink-" + UUID().uuidString + ".jpg")
        sweep()
        var task: UIBackgroundTaskIdentifier = .invalid
        let endTask = { DispatchQueue.main.async { if task != .invalid { UIApplication.shared.endBackgroundTask(task); task = .invalid } } }
        let begin = { task = UIApplication.shared.beginBackgroundTask(withName: "roar-shrink") { endTask() } }
        if Thread.isMainThread { begin() } else { DispatchQueue.main.sync(execute: begin) }
        engine.begin(id)
        let fail: (String) -> Void = { m in self.engine.end(id); endTask(); call.reject(m) }
        let num: (String) -> Double? = { (call.options[$0] as? NSNumber)?.doubleValue }
        let from = num("from"), to = num("to")
        let run: (AVAsset) -> Void = { asset in
            self.engine.make(asset: asset, from: from, to: to, out: out, id: id) { err, part in
                if let err = err { fail(err.localizedDescription); return }
                self.engine.end(id)
                let size = ((try? FileManager.default.attributesOfItem(atPath: out.path))?[.size] as? NSNumber)?.intValue ?? 0
                var ret: [String: Any] = ["path": out.path, "size": size, "trimmed": part != nil, "seconds": CMTimeGetSeconds(AVURLAsset(url: out).duration)]
                if self.poster(asset: asset, part: part, to: still) { ret["poster"] = still.path }
                endTask()
                call.resolve(ret)
            }
        }
        if let ident = call.getString("identifier"), !ident.isEmpty {
            guard let ph = PHAsset.fetchAssets(withLocalIdentifiers: [ident], options: nil).firstObject else { fail("video not found"); return }
            let o = PHVideoRequestOptions()
            o.isNetworkAccessAllowed = true   // a video kept in iCloud is fetched first
            o.deliveryMode = .highQualityFormat
            o.version = .current
            PHImageManager.default().requestAVAsset(forVideo: ph, options: o) { av, _, _ in
                guard let av = av else { fail("video not readable"); return }
                DispatchQueue.global(qos: .userInitiated).async { run(av) }
            }
            return
        }
        guard let raw = call.getString("path") else { fail("no path"); return }
        let src = raw.hasPrefix("file://") ? (URL(string: raw) ?? URL(fileURLWithPath: raw)) : URL(fileURLWithPath: raw)
        DispatchQueue.global(qos: .userInitiated).async { run(AVURLAsset(url: src)) }
    }

    // the page has read what it was given: the copies go
    @objc func drop(_ call: CAPPluginCall) {
        let tmp = FileManager.default.temporaryDirectory.standardizedFileURL.path
        for p in call.getArray("paths", String.self) ?? [] {
            let u = URL(fileURLWithPath: p).standardizedFileURL
            if u.path.hasPrefix(tmp) && u.lastPathComponent.hasPrefix("roar-shrink-") { try? FileManager.default.removeItem(at: u) }
        }
        call.resolve()
    }

    // old leftovers: our own results, and the whole copies the library plugin leaves in Caches (video-N.mov, hundreds of MB each)
    private func sweep() {
        let fm = FileManager.default
        let old = Date().addingTimeInterval(-3600)
        let places: [(URL, (String) -> Bool)] = [
            (fm.temporaryDirectory, { $0.hasPrefix("roar-shrink-") }),
            (fm.urls(for: .cachesDirectory, in: .userDomainMask)[0], { $0.range(of: "^(video|image)-[0-9]+\\.", options: .regularExpression) != nil }),
        ]
        for (dir, mine) in places {
            guard let items = try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: [.contentModificationDateKey]) else { continue }
            for u in items where mine(u.lastPathComponent) {
                let d = (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? Date()
                if d < old { try? fm.removeItem(at: u) }
            }
        }
    }

    // one still of the video for the chat, made here so the page need not play the clip to get it
    private func poster(asset: AVAsset, part: CMTimeRange?, to url: URL) -> Bool {
        let gen = AVAssetImageGenerator(asset: asset)
        gen.appliesPreferredTrackTransform = true
        gen.maximumSize = CGSize(width: 640, height: 640)
        let dur = CMTimeGetSeconds(part?.duration ?? asset.duration)
        let at = CMTime(seconds: CMTimeGetSeconds(part?.start ?? .zero) + min(0.5, max(0, dur / 2)), preferredTimescale: 600)
        guard let cg = try? gen.copyCGImage(at: at, actualTime: nil), let data = UIImage(cgImage: cg).jpegData(compressionQuality: 0.72) else { return false }
        return (try? data.write(to: url)) != nil
    }

    private var pending: CAPPluginCall?

    @objc func pick(_ call: CAPPluginCall) {
        let multiple = call.getBool("multiple") ?? true
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("no view"); return }
            self.pending = call
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.audio], asCopy: true)
            picker.allowsMultipleSelection = multiple
            picker.delegate = self
            vc.present(picker, animated: true)
        }
    }

    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let call = pending else { return }
        pending = nil
        let tmp = FileManager.default.temporaryDirectory
        var paths: [String] = []
        for u in urls {
            let dest = tmp.appendingPathComponent(UUID().uuidString + "-" + u.lastPathComponent)
            do {
                if FileManager.default.fileExists(atPath: dest.path) { try FileManager.default.removeItem(at: dest) }
                try FileManager.default.copyItem(at: u, to: dest)
                paths.append(dest.path)
            } catch {
                paths.append(u.path)
            }
        }
        call.resolve(["paths": paths])
    }

    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pending?.resolve(["cancelled": true])
        pending = nil
    }
}
