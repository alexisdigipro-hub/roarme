import Foundation
// swiftc RoarScout/Optics.swift RoarScout/Gear.swift tests/main.swift: the numbers against ones known from elsewhere
var bad = 0
func near(_ what: String, _ got: Double, _ want: Double, _ by: Double = 0.05) {
    let ok = abs(got - want) <= by
    print(ok ? "ok  " : "FAIL", what, String(format: "%.3f (want %.3f)", got, want)); if !ok { bad += 1 }
}
func yes(_ what: String, _ ok: Bool) { print(ok ? "ok  " : "FAIL", what); if !ok { bad += 1 } }
let ff = Extent(w: 36, h: 24)
// the angles every full frame lens table prints
near("FF 50 mm across", Optics.degrees(Optics.target(sensor: ff, focal: 50).w), 39.6)
near("FF 50 mm down", Optics.degrees(Optics.target(sensor: ff, focal: 50).h), 27.0)
near("FF 24 mm across", Optics.degrees(Optics.target(sensor: ff, focal: 24).w), 73.7)
near("FF 85 mm across", Optics.degrees(Optics.target(sensor: ff, focal: 85).w), 23.9)
near("span and degrees undo each other", Optics.degrees(Optics.span(67.3)), 67.3, 1e-9)
let a35 = Extent(w: 27.99, h: 19.22)
near("50 on ALEXA 35 as full frame", Optics.fullFrame(Optics.target(sensor: a35, focal: 50)), 64.31, 0.01)
let ana = Optics.target(sensor: Extent(w: 22.05, h: 18.67), focal: 40, squeeze: 2)
near("2x anamorphic sees as a 20 across", Optics.degrees(ana.w), Optics.degrees(22.05 / 20), 1e-9)
near("2x anamorphic is a 40 down", ana.h, 18.67 / 40, 1e-9)
near("CinemaScope opens to 2.36", ana.ratio, 2.362, 0.001)
near("1.4 extender on 100", Optics.target(sensor: ff, focal: 100, extender: 1.4).w, 36.0 / 140, 1e-9)
near("on its side", Optics.target(sensor: ff, focal: 50, vertical: true).ratio, 24.0 / 36, 1e-9)
let t = Extent(w: 1.5, h: 1)
near("2.39 in 3:2 keeps the width", Optics.inside(2.39, of: t).w, 1.5, 1e-9)
near("2.39 in 3:2 height", Optics.inside(2.39, of: t).h, 1.5 / 2.39, 1e-9)
near("9:16 in 3:2 keeps the height", Optics.inside(9.0 / 16, of: t).h, 1, 1e-9)
let phone = [105.0, 70, 17].map { Optics.phone(degrees: $0, portrait: false) }
func lens(_ f: Double, _ p: [Extent] = phone) -> (index: Int, covers: Bool) { Optics.pick(p, for: Optics.target(sensor: a35, focal: f))! }
yes("18 mm takes the ultra wide", lens(18).index == 0 && lens(18).covers)
yes("35 mm takes the main lens", lens(35).index == 1 && lens(35).covers)
yes("135 mm takes the tele", lens(135).index == 2 && lens(135).covers)
yes("8 mm is wider than the phone", lens(8).index == 0 && !lens(8).covers)
let t12 = Optics.target(sensor: a35, focal: 10), f12 = Optics.inside(2.39, of: t12)
yes("a frame the phone sees inside a sensor it does not see whole", {
    let p = [Extent(w: 2.9, h: 1.5)]
    return Optics.pick(p, for: t12)!.covers == false && Optics.pick(p, for: t12, frame: f12)!.covers
}())
let up = [105.0, 70, 17].map { Optics.phone(degrees: $0, portrait: true) }
yes("held upright 25 mm needs the ultra wide", lens(25, up).index == 0 && lens(25).index == 1)
for f in [18.0, 25, 35, 50, 85, 135, 300] {
    let g = Optics.target(sensor: a35, focal: f), l = phone[lens(f).index], z = Optics.zoom(lens: l, target: g)
    yes("\(f) mm: the zoom \(String(format: "%.2f", z)) leaves the frame whole", z >= 1 && l.times(1 / z).holds(g))
}
for c in Gear.cameras {
    yes("\(c.id) has modes, each once", !c.modes.isEmpty && Set(c.modes.map(\.name)).count == c.modes.count)
    for m in c.modes { yes("\(c.name) \(m.name) \(m.w)x\(m.h)", m.w > 4 && m.w < 75 && m.h > 4 && m.h < 55) }
    for m in c.modes { // a mode that names its shape must have it
        guard let s = m.name.split(separator: " ").first(where: { $0.contains(":") }) else { continue }
        let p = s.split(separator: ":").compactMap { Double($0) }
        var want = p[0] / p[1]; if p[0] == 17 { want = 256.0 / 135 }
        yes("   its shape is \(s)", abs(m.w / m.h / want - 1) < 0.05)
    }
}
yes("camera ids are each once", Set(Gear.cameras.map(\.id)).count == Gear.cameras.count)
for s in Gear.lensSets { yes("\(s.name) goes up", s.focals == s.focals.sorted() && Set(s.focals).count == s.focals.count) }
print(bad == 0 ? "ALL GOOD" : "\(bad) FAILED"); exit(bad == 0 ? 0 : 1)
