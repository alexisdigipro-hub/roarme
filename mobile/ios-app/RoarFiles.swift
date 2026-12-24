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
        CAPPluginMethod(name: "drop", returnType: CAPPluginReturnPromise),
    ]
    // videos being made smaller, by the page's id: their share done so far (Alex, 6 Dec 2026)
    private var shares: [String: Double] = [:]
    private let shareLock = NSLock()
    private func setShare(_ id: String, _ p: Double?) { shareLock.lock(); shares[id] = p; shareLock.unlock() }

    @objc func progress(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        shareLock.lock(); let p = shares[id] ?? 0; shareLock.unlock()
        call.resolve(["p": p])
    }

    /* A video made smaller by the phone itself: H.264 at most 1280 on its long side at about 2.5 Mbit/s (less for a
       long clip, so it still fits the chat's 100 MB) with AAC sound, read and written by the hardware (AVAssetReader /
       Writer), so a long clip takes seconds, not its whole length. Takes { path } (a file) or { identifier } (a video of
       the photo library, read where it lies: no copy is made and nothing goes through the page; Alex, 6 Dec 2026:
       "why is it slow, the others are much faster"). With { from, to } in seconds only that part of it (Alex, 24 Dec 2026).
       Falls back to Apple's 720p export. Answers { path, size, poster, trimmed }. */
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
        setShare(id, 0)
        let fail: (String) -> Void = { m in self.setShare(id, nil); endTask(); call.reject(m) }
        let from = call.getDouble("from"), to = call.getDouble("to")
        let run: (AVAsset) -> Void = { asset in
            var part: CMTimeRange? = nil
            if let a = from, let b = to {
                let end = min(b, CMTimeGetSeconds(asset.duration))
                guard a >= 0, end - a >= 0.3 else { fail("bad part"); return }
                part = CMTimeRange(start: CMTime(seconds: a, preferredTimescale: 600), end: CMTime(seconds: end, preferredTimescale: 600))
            }
            let finish: (Error?) -> Void = { err in
                self.setShare(id, nil)
                if let err = err { endTask(); call.reject(err.localizedDescription); return }
                let size = ((try? FileManager.default.attributesOfItem(atPath: out.path))?[.size] as? NSNumber)?.intValue ?? 0
                var ret: [String: Any] = ["path": out.path, "size": size, "trimmed": part != nil]
                if self.poster(asset: asset, part: part, to: still) { ret["poster"] = still.path }
                endTask()
                call.resolve(ret)
            }
            self.shrink(asset: asset, part: part, out: out, id: id) { err in
                if err == nil { finish(nil); return }
                try? FileManager.default.removeItem(at: out)
                self.export(asset: asset, part: part, out: out, id: id, done: finish)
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

    private func export(asset: AVAsset, part: CMTimeRange?, out: URL, id: String, done: @escaping (Error?) -> Void) {
        guard let ex = AVAssetExportSession(asset: asset, presetName: AVAssetExportPreset1280x720) else {
            done(NSError(domain: "RoarFiles", code: 2, userInfo: [NSLocalizedDescriptionKey: "export not possible"])); return
        }
        ex.outputURL = out
        ex.outputFileType = .mp4
        if let part = part { ex.timeRange = part }
        ex.shouldOptimizeForNetworkUse = true
        let timer = DispatchSource.makeTimerSource(queue: .global())
        timer.schedule(deadline: .now(), repeating: 0.3)
        timer.setEventHandler { self.setShare(id, Double(ex.progress)) }
        timer.resume()
        ex.exportAsynchronously {
            timer.cancel()
            done(ex.status == .completed ? nil : (ex.error ?? NSError(domain: "RoarFiles", code: 3, userInfo: [NSLocalizedDescriptionKey: "export failed"])))
        }
    }

    private func shrink(asset: AVAsset, part: CMTimeRange?, out: URL, id: String, done: @escaping (Error?) -> Void) {
        let fail = { (m: String) in done(NSError(domain: "RoarFiles", code: 1, userInfo: [NSLocalizedDescriptionKey: m])) }
        guard let vt = asset.tracks(withMediaType: .video).first else { fail("no video track"); return }
        let dur = max(0.1, CMTimeGetSeconds(part?.duration ?? asset.duration))
        let start = part?.start ?? .zero
        let reader: AVAssetReader
        let writer: AVAssetWriter
        do { reader = try AVAssetReader(asset: asset); writer = try AVAssetWriter(outputURL: out, fileType: .mp4) } catch { done(error); return }
        if let part = part { reader.timeRange = part }
        writer.shouldOptimizeForNetworkUse = true
        let nat = vt.naturalSize
        let k = min(1, 1280 / max(abs(nat.width), abs(nat.height), 1))
        let w = max(2, Int((abs(nat.width) * k / 2).rounded()) * 2)
        let h = max(2, Int((abs(nat.height) * k / 2).rounded()) * 2)
        // a long clip gets fewer bits a second so the whole of it stays under the chat's 100 MB (down to 0.9 Mbit/s);
        // a clip that is already lighter than that is not made heavier
        var bps = min(2_500_000.0, max(900_000.0, 94_000_000.0 * 8 / dur - 96_000))
        let had = Double(vt.estimatedDataRate)
        if k == 1 && had > 200_000 && had < bps { bps = had }
        let rec709: [String: Any] = [
            AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
            AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
            AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
        ]
        // an HDR clip (the iPhone's own videos) is brought to ordinary colours as it is read, or it comes out washed
        var readSet: [String: Any] = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]
        let hdr = vt.hasMediaCharacteristic(.containsHDRVideo)
        if hdr { readSet[AVVideoColorPropertiesKey] = rec709 }
        let vOut = AVAssetReaderTrackOutput(track: vt, outputSettings: readSet)
        vOut.alwaysCopiesSampleData = false
        guard reader.canAdd(vOut) else { fail("cannot read video"); return }
        reader.add(vOut)
        var writeSet: [String: Any] = [
            AVVideoCodecKey: AVVideoCodecType.h264,
            AVVideoWidthKey: w,
            AVVideoHeightKey: h,
            AVVideoScalingModeKey: AVVideoScalingModeResizeAspectFill,
            AVVideoCompressionPropertiesKey: [
                AVVideoAverageBitRateKey: Int(bps),
                AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
                AVVideoMaxKeyFrameIntervalKey: 60,
            ],
        ]
        if hdr { writeSet[AVVideoColorPropertiesKey] = rec709 }
        let vIn = AVAssetWriterInput(mediaType: .video, outputSettings: writeSet)
        vIn.transform = vt.preferredTransform
        vIn.expectsMediaDataInRealTime = false
        guard writer.canAdd(vIn) else { fail("cannot write video"); return }
        writer.add(vIn)
        var pairs: [(AVAssetReaderOutput, AVAssetWriterInput, Bool)] = [(vOut, vIn, true)]
        if let at = asset.tracks(withMediaType: .audio).first {
            var ch = 2
            if let fd = at.formatDescriptions.first, let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(fd as! CMAudioFormatDescription) {
                ch = max(1, min(2, Int(asbd.pointee.mChannelsPerFrame)))
            }
            let aOut = AVAssetReaderTrackOutput(track: at, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVNumberOfChannelsKey: ch, AVSampleRateKey: 44100])
            let aIn = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVNumberOfChannelsKey: ch, AVSampleRateKey: 44100, AVEncoderBitRateKey: 96_000])
            aIn.expectsMediaDataInRealTime = false
            if reader.canAdd(aOut) && writer.canAdd(aIn) { reader.add(aOut); writer.add(aIn); pairs.append((aOut, aIn, false)) }
        }
        guard writer.startWriting(), reader.startReading() else { fail("could not start"); return }
        writer.startSession(atSourceTime: start)
        let group = DispatchGroup()
        for (n, (o, i, isVideo)) in pairs.enumerated() {
            group.enter()
            var ended = false
            let q = DispatchQueue(label: "roar-shrink-\(n)")
            i.requestMediaDataWhenReady(on: q) {
                if ended { return }
                while i.isReadyForMoreMediaData {
                    guard reader.status == .reading, let sb = o.copyNextSampleBuffer() else {
                        ended = true; i.markAsFinished(); group.leave(); return
                    }
                    if isVideo { self.setShare(id, min(0.99, max(0, CMTimeGetSeconds(CMTimeSubtract(CMSampleBufferGetPresentationTimeStamp(sb), start)) / dur))) }
                    if !i.append(sb) { ended = true; reader.cancelReading(); i.markAsFinished(); group.leave(); return }
                }
            }
        }
        group.notify(queue: .global()) {
            if reader.status == .failed || writer.status == .failed {
                reader.cancelReading(); writer.cancelWriting()
                done(writer.error ?? reader.error ?? NSError(domain: "RoarFiles", code: 4, userInfo: [NSLocalizedDescriptionKey: "shrink failed"]))
                return
            }
            writer.finishWriting { done(writer.status == .completed ? nil : (writer.error ?? NSError(domain: "RoarFiles", code: 5, userInfo: nil))) }
        }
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
