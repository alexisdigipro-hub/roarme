// The Files app straight away for sound (Alex, 5 Dec 2026: the attach sheet's Audio offered Photo Library and Take
// Video, since the web view's own file picker shows them for any audio input). RoarFiles.pick { kind: 'audio',
// multiple } opens the document picker for sound files only and answers { paths: [...] } (copies in the app's
// temporary folder, read by the page through convertFileSrc), { cancelled: true } when closed.
import UIKit
import UniformTypeIdentifiers
import AVFoundation
import Capacitor

@objc(RoarFilesPlugin)
public class RoarFilesPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "RoarFilesPlugin"
    public let jsName = "RoarFiles"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "compress", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "progress", returnType: CAPPluginReturnPromise),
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

    /* A video made smaller by the phone itself: H.264 at most 1280 on its long side at about 1.8 Mbit/s with AAC
       sound, the same measure the page's own way uses, read and written by the hardware (AVAssetReader / Writer), so
       a long clip takes seconds, not its whole length. Falls back to Apple's 720p export. Answers { path, size }. */
    @objc func compress(_ call: CAPPluginCall) {
        guard let raw = call.getString("path") else { call.reject("no path"); return }
        let id = call.getString("id") ?? UUID().uuidString
        let src = raw.hasPrefix("file://") ? (URL(string: raw) ?? URL(fileURLWithPath: raw)) : URL(fileURLWithPath: raw)
        let out = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".mp4")
        var task: UIBackgroundTaskIdentifier = .invalid
        let begin = { task = UIApplication.shared.beginBackgroundTask(withName: "roar-shrink") { } }
        if Thread.isMainThread { begin() } else { DispatchQueue.main.sync(execute: begin) }
        setShare(id, 0)
        let finish: (Error?) -> Void = { err in
            self.setShare(id, nil)
            DispatchQueue.main.async { if task != .invalid { UIApplication.shared.endBackgroundTask(task) } }
            if let err = err { call.reject(err.localizedDescription); return }
            let size = ((try? FileManager.default.attributesOfItem(atPath: out.path))?[.size] as? NSNumber)?.intValue ?? 0
            call.resolve(["path": out.path, "size": size])
        }
        shrink(src: src, out: out, id: id) { err in
            if err == nil { finish(nil); return }
            try? FileManager.default.removeItem(at: out)
            self.export(src: src, out: out, id: id, done: finish)
        }
    }

    private func export(src: URL, out: URL, id: String, done: @escaping (Error?) -> Void) {
        let asset = AVURLAsset(url: src)
        guard let ex = AVAssetExportSession(asset: asset, presetName: AVAssetExportPreset1280x720) else {
            done(NSError(domain: "RoarFiles", code: 2, userInfo: [NSLocalizedDescriptionKey: "export not possible"])); return
        }
        ex.outputURL = out
        ex.outputFileType = .mp4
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

    private func shrink(src: URL, out: URL, id: String, done: @escaping (Error?) -> Void) {
        let fail = { (m: String) in done(NSError(domain: "RoarFiles", code: 1, userInfo: [NSLocalizedDescriptionKey: m])) }
        let asset = AVURLAsset(url: src)
        guard let vt = asset.tracks(withMediaType: .video).first else { fail("no video track"); return }
        let dur = max(0.1, CMTimeGetSeconds(asset.duration))
        let reader: AVAssetReader
        let writer: AVAssetWriter
        do { reader = try AVAssetReader(asset: asset); writer = try AVAssetWriter(outputURL: out, fileType: .mp4) } catch { done(error); return }
        writer.shouldOptimizeForNetworkUse = true
        let nat = vt.naturalSize
        let k = min(1, 1280 / max(abs(nat.width), abs(nat.height), 1))
        let w = max(2, Int((abs(nat.width) * k / 2).rounded()) * 2)
        let h = max(2, Int((abs(nat.height) * k / 2).rounded()) * 2)
        let vOut = AVAssetReaderTrackOutput(track: vt, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange])
        vOut.alwaysCopiesSampleData = false
        guard reader.canAdd(vOut) else { fail("cannot read video"); return }
        reader.add(vOut)
        let vIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264,
            AVVideoWidthKey: w,
            AVVideoHeightKey: h,
            AVVideoScalingModeKey: AVVideoScalingModeResizeAspectFill,
            AVVideoCompressionPropertiesKey: [
                AVVideoAverageBitRateKey: 1_800_000,
                AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
                AVVideoMaxKeyFrameIntervalKey: 60,
            ],
        ])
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
        writer.startSession(atSourceTime: .zero)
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
                    if isVideo { self.setShare(id, min(0.99, CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sb)) / dur)) }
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
