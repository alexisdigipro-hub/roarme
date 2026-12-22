import Foundation
import UniformTypeIdentifiers
import AVFoundation
import UIKit
import ImageIO

// Sending, as roartransfer.com does (roartransfer-r2): each file goes up to R2 in 16 MB pieces (UploadEngine.swift
// carries them, also with the phone locked), then one link for everything (bundle). The files are the originals the
// phone has, never made smaller.
struct Picked: Identifiable, Hashable {
    let id = UUID()
    let url: URL      // a copy in the Outbox (UploadEngine)
    let name: String
    let size: Int64
    let type: String
    var isMedia: Bool { type.hasPrefix("video/") || type.hasPrefix("image/") }

    static func from(_ url: URL, name: String? = nil) -> Picked {
        let n = name ?? url.lastPathComponent
        let size = (try? FileManager.default.attributesOfItem(atPath: url.path)[.size] as? NSNumber)?.int64Value ?? 0
        let t = UTType(filenameExtension: (n as NSString).pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        return Picked(url: url, name: n, size: size, type: t)
    }

    // a new folder of the Outbox for one file
    static func place(_ name: String) throws -> URL {
        let dir = UploadEngine.outbox.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let clean = name.replacingOccurrences(of: "/", with: "_")
        return dir.appendingPathComponent(clean.isEmpty ? "file" : clean)
    }
    // read while the phone is locked too, since the file goes up then as well
    static func unlock(_ url: URL) {
        try? FileManager.default.setAttributes([.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication], ofItemAtPath: url.path)
    }

    // a file that came in for a moment (the picker's own copy): kept in the Outbox until it is sent
    static func copy(_ src: URL, name: String? = nil) throws -> Picked {
        let dest = try place(name ?? src.lastPathComponent)
        try FileManager.default.copyItem(at: src, to: dest)
        unlock(dest)
        return from(dest)
    }

    func remove() { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
    var up: UpFile { UpFile(id: url.deletingLastPathComponent().lastPathComponent, name: url.lastPathComponent, size: size, type: type) }
}

@MainActor
final class Uploader: ObservableObject {
    static let shared = Uploader()
    // what is chosen to send, kept while moving between the tabs
    @Published var picked: [Picked] = []
    @Published var sentBytes: Int64 = 0
    @Published var totalBytes: Int64 = 0
    @Published var current = ""
    @Published var left = ""
    @Published var busy = false
    @Published var link: String?
    @Published var mailed = 0
    @Published var errors: [String] = []

    func send(_ files: [Picked], days: Int, title: String, message: String, password: String, recipients: [String] = [], notify: Bool = true, payLock: Bool = false) {
        guard !busy, !files.isEmpty else { return }
        link = nil; errors = []; mailed = 0
        guard !UploadEngine.shared.active else { errors = [t("Another upload is running. Wait for it to finish.")]; return }
        busy = true
        if Notify.on { Notify.ask() }
        sentBytes = 0; totalBytes = files.reduce(0) { $0 + $1.size }; current = files[0].name; left = ""
        var j = UpJob(drive: false, owner: Session.shared.userId, files: files.map { $0.up }, days: days)
        j.title = title; j.message = message; j.password = password; j.recipients = recipients; j.notify = notify; j.payLock = payLock
        UploadEngine.shared.start(j)
    }

    func stop() { UploadEngine.shared.stop() }

    // ---- what the engine tells ----
    func resume(_ j: UpJob) {
        busy = true; link = nil; errors = []
        picked = j.files.map { $0.picked }
        totalBytes = j.files.reduce(0) { $0 + $1.size }; current = j.files.first?.name ?? ""
    }
    func progress(done: Int64, total: Int64, name: String, left: String) {
        sentBytes = done; totalBytes = total
        if current != name { current = name }
        if self.left != left { self.left = left }
    }
    func stopped() { busy = false; errors = [] }

    // sent files leave the phone's Outbox; what did not go stays chosen, ready to be sent again
    func finished(link l: String?, mailed m: Int, files: [UpFile]) {
        let bad = files.filter { $0.token == nil }
        for f in files where f.token != nil { f.picked.remove() }
        let had = picked
        picked = bad.map { b in had.first { $0.url.lastPathComponent == b.name && $0.url.deletingLastPathComponent().lastPathComponent == b.id } ?? b.picked }
        errors = bad.map { "\($0.name): \(t($0.error ?? "Could not finish the upload."))" }
        link = l; mailed = m; busy = false
        Glass.tap(.medium)
    }

    /// A frame of the first video (with a play sign) or the first picture, 1200 x 630 JPEG as a data URL
    nonisolated static func cover(_ files: [Picked]) async -> String? {
        let vid = files.first { $0.type.hasPrefix("video/") }
        let pic = files.first { $0.type.hasPrefix("image/") && !$0.type.contains("svg") }
        var img: CGImage?
        if let v = vid { img = await frame(v.url) }
        else if let p = pic, let src = CGImageSourceCreateWithURL(p.url as CFURL, nil) {
            // read small from the start: a 48 MP photo is never opened whole
            img = CGImageSourceCreateThumbnailAtIndex(src, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 1800,
            ] as CFDictionary)
        }
        guard let src = img else { return nil }
        let W: CGFloat = 1200, H: CGFloat = 630, w = CGFloat(src.width), h = CGFloat(src.height), k = max(W / w, H / h)
        let fmt = UIGraphicsImageRendererFormat(); fmt.scale = 1; fmt.opaque = true
        let out = UIGraphicsImageRenderer(size: CGSize(width: W, height: H), format: fmt).image { ctx in
            UIColor(white: 0.07, alpha: 1).setFill(); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
            UIImage(cgImage: src).draw(in: CGRect(x: (W - w * k) / 2, y: (H - h * k) / 2, width: w * k, height: h * k))
            if vid != nil {
                let c = CGRect(x: W / 2 - 64, y: H / 2 - 64, width: 128, height: 128)
                UIColor(white: 0, alpha: 0.45).setFill(); UIBezierPath(ovalIn: c).fill()
                UIColor(white: 1, alpha: 0.55).setStroke(); let ring = UIBezierPath(ovalIn: c); ring.lineWidth = 3; ring.stroke()
                let tri = UIBezierPath(); tri.move(to: CGPoint(x: W / 2 - 18, y: H / 2 - 28)); tri.addLine(to: CGPoint(x: W / 2 + 30, y: H / 2)); tri.addLine(to: CGPoint(x: W / 2 - 18, y: H / 2 + 28)); tri.close()
                UIColor.white.setFill(); tri.fill()
            }
        }
        guard let jpg = out.jpegData(compressionQuality: 0.8) else { return nil }
        return "data:image/jpeg;base64," + jpg.base64EncodedString()
    }

    // as the website's makeCover: about the 6th to 7th second (most videos open on black or a title), a little further
    // on if that one is dark, then earlier ones, else the brightest seen; a short video gives its middle first
    nonisolated private static func frame(_ url: URL) async -> CGImage? {
        let asset = AVURLAsset(url: url)
        let gen = AVAssetImageGenerator(asset: asset)
        gen.appliesPreferredTrackTransform = true
        gen.maximumSize = CGSize(width: 1800, height: 1800)
        gen.requestedTimeToleranceBefore = CMTime(seconds: 0.5, preferredTimescale: 600)
        gen.requestedTimeToleranceAfter = CMTime(seconds: 0.5, preferredTimescale: 600)
        let long = (try? await asset.load(.duration))?.seconds ?? 10
        let d = long.isFinite && long > 0 ? long : 10
        var at = [6.5, 7.5, 9, d / 3, 3, 0.8].filter { $0 < d - 0.1 }
        if d <= 6.6 { at.insert(d / 2, at: 0) }
        at.append(0)
        var best: (img: CGImage, light: Double)?
        for s in at {
            guard let im = try? await gen.image(at: CMTime(seconds: s, preferredTimescale: 600)).image else { continue }
            let l = light(im)
            if l >= 40 { return im }
            if l > (best?.light ?? 0) { best = (im, l) }
        }
        // nothing but black: the general RoarTransfer card instead
        if let b = best, b.light >= 22 { return b.img }
        return nil
    }
    // how bright a picture is, 0 to 255
    nonisolated private static func light(_ im: CGImage) -> Double {
        var px = [UInt8](repeating: 0, count: 32 * 32)
        let ok = px.withUnsafeMutableBytes { b -> Bool in
            guard let c = CGContext(data: b.baseAddress, width: 32, height: 32, bitsPerComponent: 8, bytesPerRow: 32, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
            c.interpolationQuality = .medium
            c.draw(im, in: CGRect(x: 0, y: 0, width: 32, height: 32))
            return true
        }
        return ok ? Double(px.reduce(0) { $0 + Int($1) }) / 1024 : 0
    }
}
