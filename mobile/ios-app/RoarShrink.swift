import AVFoundation

/* The engine that makes a video smaller, or cuts a part of it, on the phone's own hardware (Alex, 6 and 24 Dec 2026).
   Apart from RoarFiles.swift, with nothing of UIKit or Capacitor in it, so the check on GitHub's Mac runs it on real
   clips (mobile/tests/main.swift) before it ever reaches a phone: a cut has to come out as long as it was asked. */
final class RoarShrink {
    // videos being made smaller, by the page's id: their share done so far, how to stop each, and those told to stop
    private var shares: [String: Double] = [:]
    private var stops: [String: () -> Void] = [:]
    private var stopped: Set<String> = []
    private let lock = NSLock()
    func share(_ id: String) -> Double { lock.lock(); defer { lock.unlock() }; return shares[id] ?? 0 }
    private func setShare(_ id: String, _ p: Double) { lock.lock(); shares[id] = p; lock.unlock() }
    private func setStop(_ id: String, _ f: (() -> Void)?) { lock.lock(); stops[id] = f; lock.unlock() }
    func isStopped(_ id: String) -> Bool { lock.lock(); defer { lock.unlock() }; return stopped.contains(id) }
    func begin(_ id: String) { setShare(id, 0) }
    func end(_ id: String) { lock.lock(); shares[id] = nil; stops[id] = nil; stopped.remove(id); lock.unlock() }
    // the editor was closed, or only a part is wanted now: the work on the whole clip ends
    func stop(_ id: String) {
        lock.lock()
        guard shares[id] != nil else { lock.unlock(); return }
        stopped.insert(id)
        let f = stops[id]
        lock.unlock()
        f?()
    }

    private var first_ = ""            // why the first way did not do, for the check on the Mac
    private(set) var firstError: String { get { lock.lock(); defer { lock.unlock() }; return first_ } set { lock.lock(); first_ = newValue; lock.unlock() } }

    static func err(_ m: String, _ n: Int = 1) -> NSError { NSError(domain: "RoarFiles", code: n, userInfo: [NSLocalizedDescriptionKey: m]) }

    // from and to in seconds, or nil for the whole clip. A cut that did not come out as long as asked is an error, never
    // passed on as if it were right: first the reader and writer, then Apple's export, then the error
    func make(asset: AVAsset, from: Double?, to: Double?, out: URL, id: String, done: @escaping (Error?, CMTimeRange?) -> Void) {
        var part: CMTimeRange? = nil
        if let a = from, let b = to {
            let end = min(b, CMTimeGetSeconds(asset.duration))
            guard a >= 0, end - a >= 0.3 else { done(RoarShrink.err("bad part \(a) \(b)"), nil); return }
            part = CMTimeRange(start: CMTime(seconds: a, preferredTimescale: 600), end: CMTime(seconds: end, preferredTimescale: 600))
        }
        let check: (Error?) -> Error? = { e in
            if let e = e { return e }
            guard let part = part else { return nil }
            let got = CMTimeGetSeconds(AVURLAsset(url: out).duration), want = CMTimeGetSeconds(part.duration)
            return abs(got - want) <= 0.75 ? nil : RoarShrink.err("cut is \(got) s, asked \(want) s", 6)
        }
        shrink(asset: asset, part: part, out: out, id: id) { e1 in
            guard let first = check(e1) else { done(nil, part); return }
            self.firstError = first.localizedDescription
            try? FileManager.default.removeItem(at: out)
            if self.isStopped(id) { done(first, nil); return }
            self.export(asset: asset, part: part, out: out, id: id) { e2 in
                if let second = check(e2) {
                    try? FileManager.default.removeItem(at: out)
                    done(RoarShrink.err("\(first.localizedDescription) / \(second.localizedDescription)", 7), nil)
                } else { done(nil, part) }
            }
        }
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
        setStop(id) { ex.cancelExport() }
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
        // the phone stops the encoder when the app is left for a moment: the writer has failed by itself then, and telling a
        // failed writer that its input is over is an exception that closes the app
        let over = { (i: AVAssetWriterInput) in if writer.status == .writing { i.markAsFinished() } }
        // nothing is cancelled from outside while a picture is being read or written: each queue sees that the work was
        // stopped (or that the other one failed) before its next picture and ends by itself, then everything is let go
        let flag = NSLock(); var failed = false
        let broken = { flag.lock(); failed = true; flag.unlock() }
        let isBroken = { () -> Bool in flag.lock(); defer { flag.unlock() }; return failed }
        let group = DispatchGroup()
        for (n, (o, i, isVideo)) in pairs.enumerated() {
            group.enter()
            var ended = false
            let q = DispatchQueue(label: "roar-shrink-\(n)")
            i.requestMediaDataWhenReady(on: q) {
                if ended { return }
                while i.isReadyForMoreMediaData {
                    guard !self.isStopped(id), !isBroken(), writer.status == .writing, reader.status == .reading, let sb = o.copyNextSampleBuffer() else {
                        ended = true; over(i); group.leave(); return
                    }
                    if isVideo { self.setShare(id, min(0.99, max(0, CMTimeGetSeconds(CMTimeSubtract(CMSampleBufferGetPresentationTimeStamp(sb), start)) / dur))) }
                    if !i.append(sb) { ended = true; broken(); over(i); group.leave(); return }
                }
            }
        }
        group.notify(queue: .global()) {
            if self.isStopped(id) || isBroken() || reader.status == .failed || reader.status == .cancelled || writer.status != .writing {
                reader.cancelReading(); if writer.status == .writing { writer.cancelWriting() }
                done(writer.error ?? reader.error ?? NSError(domain: "RoarFiles", code: 4, userInfo: [NSLocalizedDescriptionKey: "shrink failed"]))
                return
            }
            writer.finishWriting { done(writer.status == .completed ? nil : (writer.error ?? NSError(domain: "RoarFiles", code: 5, userInfo: nil))) }
        }
    }
}
