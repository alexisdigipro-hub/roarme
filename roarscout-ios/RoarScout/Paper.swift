import UIKit

// pictures and the PDF
enum Paper {
    // the sensor's own picture cut out of what the phone saw; black where the phone could not see
    static func cut(_ photo: UIImage, covers live: Extent, to target: Extent, long: CGFloat = 2400) -> UIImage {
        let k = long / max(target.w, target.h)
        let size = CGSize(width: (target.w * k).rounded(), height: (target.h * k).rounded())
        return draw(size) { _ in
            UIColor.black.setFill()
            UIRectFill(CGRect(origin: .zero, size: size))
            let w = live.w * k, h = live.h * k
            photo.draw(in: CGRect(x: (size.width - w) / 2, y: (size.height - h) / 2, width: w, height: h))
        }
    }
    private static func draw(_ size: CGSize, _ what: (CGContext) -> Void) -> UIImage {
        let f = UIGraphicsImageRendererFormat()
        f.scale = 1
        f.opaque = true
        return UIGraphicsImageRenderer(size: size, format: f).image { what($0.cgContext) }
    }

    static func frameRect(_ s: Shot, in r: CGRect) -> CGRect {
        let w = r.width * s.frameView.w / s.sensorView.w, h = r.height * s.frameView.h / s.sensorView.h
        return CGRect(x: r.midX - w / 2, y: r.midY - h / 2, width: w, height: h)
    }
    static func mark(_ s: Shot, in r: CGRect, _ c: CGContext) {
        let f = frameRect(s, in: r)
        if f.width > r.width - 1, f.height > r.height - 1 { return }
        c.saveGState()
        c.setFillColor(UIColor.black.withAlphaComponent(0.6).cgColor)
        c.addRect(r); c.addRect(f)
        c.fillPath(using: .evenOdd)
        c.setStrokeColor(UIColor.white.cgColor)
        c.setLineWidth(max(r.width / 600, 0.6))
        c.stroke(f)
        c.restoreGState()
    }
    static func facts(_ s: Shot) -> String {
        var t = "\(s.camera) · \(s.mode) · \(s.lens) · \(s.ratio) · \(String(format: "%.1f°", s.degrees))"
        if let v = s.tilt { t += " · " + L("tilt", "κλίση") + String(format: " %+.0f°", v) }
        return t
    }

    // the picture that is shared: frame lines on it, the facts under it
    static func card(_ s: Shot, _ clean: UIImage, project: String) -> UIImage {
        let w = clean.size.width, u = max(w, 1500) / 100, strip = u * 8
        return draw(CGSize(width: w, height: clean.size.height + strip)) { c in
            UIColor(white: 0.07, alpha: 1).setFill()
            UIRectFill(CGRect(x: 0, y: 0, width: w, height: clean.size.height + strip))
            let r = CGRect(origin: .zero, size: clean.size)
            clean.draw(in: r)
            mark(s, in: r, c)
            let top = s.title.isEmpty ? project : "\(project) · \(s.title)"
            line(top, .systemFont(ofSize: u * 2.1, weight: .semibold), .white, CGRect(x: u * 2, y: clean.size.height + u * 1.1, width: w - u * 4, height: u * 2.8))
            line(facts(s), .systemFont(ofSize: u * 1.7), UIColor(white: 0.72, alpha: 1), CGRect(x: u * 2, y: clean.size.height + u * 4.3, width: w - u * 4, height: u * 2.4))
        }
    }
    private static func line(_ t: String, _ font: UIFont, _ color: UIColor, _ r: CGRect, lines: Bool = false) {
        var f = font
        if !lines {   // a line too long for its place is set smaller
            let w = (t as NSString).size(withAttributes: [.font: font]).width
            if w > r.width { f = font.withSize(max(font.pointSize * r.width / w * 0.98, font.pointSize * 0.5)) }
        }
        let p = NSMutableParagraphStyle()
        p.lineBreakMode = lines ? .byWordWrapping : .byTruncatingTail
        (t as NSString).draw(with: r, options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine], attributes: [.font: f, .foregroundColor: color, .paragraphStyle: p], context: nil)
    }

    // A4, two shots across and three down
    static func pdf(_ shots: [Shot], project: String, picture: (Shot) -> UIImage?) -> URL? {
        let page = CGRect(x: 0, y: 0, width: 595, height: 842), edge: CGFloat = 36, gap: CGFloat = 18
        let cw = (page.width - edge * 2 - gap) / 2, ph = cw * 0.68, ch: CGFloat = 234
        let safe = project.components(separatedBy: CharacterSet(charactersIn: "/\\:?%*|\"<>\n")).joined(separator: " ")
        let url = FileManager.default.temporaryDirectory.appending(path: "\(safe).pdf")
        let day = DateFormatter()
        day.dateStyle = .long
        let pages = max(1, (shots.count + 5) / 6)
        do {
            try UIGraphicsPDFRenderer(bounds: page).writePDF(to: url) { ctx in
                for (i, s) in shots.enumerated() {
                    if i % 6 == 0 {
                        ctx.beginPage()
                        line(project, .systemFont(ofSize: 19, weight: .bold), .black, CGRect(x: edge, y: 34, width: 360, height: 26))
                        line("\(day.string(from: Date()))   \(i / 6 + 1)/\(pages)", .systemFont(ofSize: 10), .darkGray, CGRect(x: 420, y: 42, width: 139, height: 16))
                    }
                    let k = i % 6, x = edge + CGFloat(k % 2) * (cw + gap), y = 76 + CGFloat(k / 2) * (ch + 10)
                    let box = CGRect(x: x, y: y, width: cw, height: ph)
                    UIColor(white: 0.94, alpha: 1).setFill()
                    UIRectFill(box)
                    autoreleasepool {
                        if let full = picture(s) {
                            let z = min(box.width / full.size.width, box.height / full.size.height)
                            let r = CGRect(x: box.midX - full.size.width * z / 2, y: box.midY - full.size.height * z / 2, width: full.size.width * z, height: full.size.height * z)
                            // 300 dots an inch is enough on paper
                            let px = min(1, 300 / 72 * z)
                            let img = full.preparingThumbnail(of: CGSize(width: full.size.width * px, height: full.size.height * px)) ?? full
                            img.draw(in: r)
                            mark(s, in: r, ctx.cgContext)
                        }
                    }
                    line("\(i + 1). \(s.title.isEmpty ? L("Shot", "Πλάνο") : s.title)", .systemFont(ofSize: 11, weight: .semibold), .black, CGRect(x: x, y: y + ph + 5, width: cw, height: 15))
                    line(facts(s), .systemFont(ofSize: 7.5), .darkGray, CGRect(x: x, y: y + ph + 20, width: cw, height: 20), lines: true)
                    if !s.note.isEmpty { line(s.note, .systemFont(ofSize: 8.5), .black, CGRect(x: x, y: y + ph + 41, width: cw, height: 22), lines: true) }
                }
            }
            return url
        } catch { return nil }
    }
}
