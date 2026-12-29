import Foundation

// The mathematics of the viewfinder, with nothing of the phone in it (tests/main.swift runs it by itself).
// Everything is measured on a flat picture one unit away: a view of h degrees is 2·tan(h/2) wide. On that picture two
// cameras that stand on the same spot differ only by a plain enlargement, so frames can be laid one over the other.
struct Extent: Equatable, Codable {
    var w: Double
    var h: Double
    var ratio: Double { w / h }
    var turned: Extent { Extent(w: h, h: w) }
    func times(_ k: Double) -> Extent { Extent(w: w * k, h: h * k) }
    func holds(_ o: Extent) -> Bool { w >= o.w * 0.999 && h >= o.h * 0.999 }
}

enum Optics {
    static func span(_ degrees: Double) -> Double { 2 * tan(degrees * .pi / 360) }
    static func degrees(_ span: Double) -> Double { atan(span / 2) * 360 / .pi }

    // what the cinema camera sees. An anamorphic lens sees `squeeze` times wider across; an extender multiplies the focal
    // length (a speed booster divides it); a camera laid on its side turns the whole thing.
    static func target(sensor: Extent, focal: Double, squeeze: Double = 1, extender: Double = 1, vertical: Bool = false) -> Extent {
        let f = max(focal * extender, 0.1)
        let e = Extent(w: sensor.w * squeeze / f, h: sensor.h / f)
        return vertical ? e.turned : e
    }

    // the biggest frame of this shape inside another
    static func inside(_ ratio: Double, of e: Extent) -> Extent {
        ratio >= e.ratio ? Extent(w: e.w, h: e.w / ratio) : Extent(w: e.h * ratio, h: e.h)
    }

    // one lens of the phone, 4:3, from the horizontal angle iOS gives for it (always along the long side)
    static func phone(degrees d: Double, factor: Double = 1, portrait: Bool) -> Extent {
        let w = span(d) * factor
        let e = Extent(w: w, h: w * 3 / 4)
        return portrait ? e.turned : e
    }

    // the longest lens of the phone that still sees the whole sensor; if none does, the widest, which covers if it sees
    // at least the frame drawn in the sensor
    static func pick(_ lenses: [Extent], for target: Extent, frame: Extent? = nil) -> (index: Int, covers: Bool)? {
        guard !lenses.isEmpty else { return nil }
        let fit = lenses.indices.filter { lenses[$0].holds(target) }
        if let i = fit.min(by: { lenses[$0].w < lenses[$1].w }) { return (i, true) }
        let i = lenses.indices.max(by: { lenses[$0].w < lenses[$1].w })!
        return (i, lenses[i].holds(frame ?? target))
    }

    // the zoom that keeps the frame and some room round it (sharper than enlarging the whole picture on the screen)
    static func zoom(lens: Extent, target: Extent, room: Double = 1.35, most: Double = 12) -> Double {
        min(max(min(lens.w / target.w, lens.h / target.h) / room, 1), max(most, 1))
    }

    // the focal length with the same width of view on a 36 mm wide full frame
    static func fullFrame(_ e: Extent) -> Double { 36 / e.w }
}
