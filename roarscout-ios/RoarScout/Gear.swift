import Foundation

// Cameras and lenses. Every size was read on 29 Dec 2026 from the source named beside it; a camera whose size was not
// found in a source is left out (My Camera takes any size by hand). Sizes in millimetres.
struct SensorMode: Identifiable, Hashable {
    let name: String
    let w: Double
    let h: Double
    var id: String { name }
}
struct CineCamera: Identifiable, Hashable {
    let id: String
    let maker: String
    let name: String
    let modes: [SensorMode]
}
struct LensSet: Identifiable, Hashable {
    let id: String
    let name: String
    let focals: [Double]
}

private func m(_ n: String, _ w: Double, _ h: Double) -> SensorMode { SensorMode(name: n, w: w, h: h) }

enum Gear {
    static let customID = "custom"

    static let cameras: [CineCamera] = [
        // arri.com, ALEXA 35 recording format poster
        CineCamera(id: "alexa35", maker: "ARRI", name: "ALEXA 35", modes: [
            m("4.6K 3:2 Open Gate", 27.99, 19.22), m("4.6K 16:9", 27.99, 15.75), m("4K 16:9", 24.88, 14.00), m("4K 2:1", 24.88, 12.44),
            m("3.8K 16:9", 23.33, 13.12), m("3.3K 6:5", 20.22, 16.95), m("3K 1:1", 18.66, 18.66), m("2.7K 8:9", 16.66, 18.75), m("2K 16:9 S16", 12.44, 7.00)]),
        // arri.com, ALEXA Mini LF recording formats sheet
        CineCamera(id: "minilf", maker: "ARRI", name: "ALEXA Mini LF", modes: [
            m("4.5K LF 3:2 Open Gate", 36.70, 25.54), m("4.5K LF 2.39:1", 36.70, 15.31), m("4.3K LF 16:9", 35.64, 20.05), m("3.8K LF 16:9", 31.68, 17.82),
            m("2.8K LF 1:1", 23.76, 23.76), m("3.4K S35 3:2", 28.25, 18.17), m("3.2K S35 16:9", 26.40, 14.85), m("2.8K S35 4:3", 23.76, 17.82), m("2.8K S35 16:9", 23.76, 13.37)]),
        // Wikipedia, List of large-sensor interchangeable-lens video cameras
        CineCamera(id: "mini", maker: "ARRI", name: "ALEXA Mini", modes: [m("3.4K Open Gate", 28.25, 18.17)]),
        CineCamera(id: "alexa65", maker: "ARRI", name: "ALEXA 65", modes: [m("6.5K Open Gate", 54.12, 25.58)]),
        // docs.red.com, technical specifications
        CineCamera(id: "raptorvv", maker: "RED", name: "V-RAPTOR 8K VV", modes: [m("8K 17:9", 40.96, 21.60)]),
        CineCamera(id: "raptors35", maker: "RED", name: "V-RAPTOR 8K S35", modes: [m("8K 17:9", 26.21, 13.82)]),
        // Wikipedia, same list
        CineCamera(id: "komodo", maker: "RED", name: "KOMODO 6K", modes: [m("6K 17:9", 27.03, 14.25)]),
        // sony.jp, VENICE 2 MPC-3628 recording format table
        CineCamera(id: "venice2", maker: "Sony", name: "VENICE 2 8K", modes: [
            m("8.6K 3:2", 35.9, 24.0), m("8.6K 17:9", 35.9, 19.0), m("8.2K 17:9", 34.1, 18.0), m("8.2K 2.39:1", 34.1, 14.3), m("8.1K 16:9", 33.8, 19.0),
            m("7.6K 16:9", 32.0, 18.0), m("5.8K 6:5", 24.1, 20.2), m("5.8K 4:3", 24.1, 17.8), m("5.8K 17:9", 24.1, 12.7), m("5.5K 2.39:1", 22.8, 9.55), m("5.4K 16:9", 22.6, 12.7)]),
        // Wikipedia, same list
        CineCamera(id: "burano", maker: "Sony", name: "BURANO", modes: [m("Full Frame 3:2", 35.9, 24.0)]),
        // sony.co.uk, ILME-FX3A specifications
        CineCamera(id: "fx3", maker: "Sony", name: "FX3", modes: [m("Full Frame 3:2", 35.6, 23.8)]),
        // Wikipedia, Sony FX6 and Sony FX30
        CineCamera(id: "fx6", maker: "Sony", name: "FX6", modes: [m("Full Frame 3:2", 35.6, 23.8)]),
        CineCamera(id: "fx30", maker: "Sony", name: "FX30", modes: [m("APS-C 3:2", 23.3, 15.5)]),
        // nikon-asia.com, ZR brochure
        CineCamera(id: "zr", maker: "Nikon", name: "ZR", modes: [m("FX 3:2", 35.9, 23.9)]),
        // canon-europe.com, specifications
        CineCamera(id: "c400", maker: "Canon", name: "EOS C400", modes: [m("Full Frame 3:2", 36.0, 24.0), m("Full Frame 17:9", 36.0, 19.0), m("Full Frame 16:9", 33.8, 19.0)]),
        CineCamera(id: "c80", maker: "Canon", name: "EOS C80", modes: [m("Full Frame 17:9", 36.0, 19.0), m("Full Frame 16:9", 33.8, 19.0)]),
        // Wikipedia, same list
        CineCamera(id: "c500ii", maker: "Canon", name: "EOS C500 Mark II", modes: [m("Full Frame 17:9", 38.1, 20.1)]),
        CineCamera(id: "c300iii", maker: "Canon", name: "EOS C300 Mark III", modes: [m("S35 17:9", 26.2, 13.8)]),
        CineCamera(id: "c70", maker: "Canon", name: "EOS C70", modes: [m("S35 17:9", 26.2, 13.8)]),
        CineCamera(id: "ursa17k", maker: "Blackmagic", name: "URSA Cine 17K 65", modes: [m("17K Open Gate", 50.81, 23.32)]),
        CineCamera(id: "ursa12klf", maker: "Blackmagic", name: "URSA Cine 12K LF", modes: [m("12K Open Gate", 35.64, 23.32)]),
        CineCamera(id: "ursamini12k", maker: "Blackmagic", name: "URSA Mini Pro 12K", modes: [m("12K 17:9", 27.03, 14.25)]),
        CineCamera(id: "pyxis6k", maker: "Blackmagic", name: "PYXIS 6K", modes: [m("6K Open Gate", 36.0, 24.0)]),
        CineCamera(id: "pocket6k", maker: "Blackmagic", name: "Pocket 6K (EF)", modes: [m("6K 16:9", 23.10, 12.99)]),
        CineCamera(id: "pocket4k", maker: "Blackmagic", name: "Pocket 4K", modes: [m("4K 17:9", 18.96, 10.00)]),
        CineCamera(id: "s1h", maker: "Panasonic", name: "S1H", modes: [m("Full Frame 3:2", 35.6, 23.8)]),
        // Wikipedia, List of motion picture film formats (gates given in inches, turned into mm)
        CineCamera(id: "film35", maker: "Film", name: "35 mm", modes: [
            m("Super 35 4-perf", 24.89, 18.67), m("Super 35 3-perf", 24.89, 13.87), m("Academy", 22.05, 16.03), m("Techniscope 2-perf", 22.05, 9.47),
            m("CinemaScope 4-perf", 22.05, 18.67), m("VistaVision 8-perf", 37.97, 25.17)]),
        CineCamera(id: "film16", maker: "Film", name: "16 mm", modes: [m("Super 16", 12.52, 7.42), m("Standard 16", 10.26, 7.49)]),
        CineCamera(id: "film8", maker: "Film", name: "8 mm", modes: [m("Super 8", 6.22, 4.22)]),
        CineCamera(id: "film65", maker: "Film", name: "65 mm", modes: [m("65 mm 5-perf", 52.63, 23.01), m("IMAX 15-perf", 70.41, 52.63)]),
    ]
    static var makers: [String] {
        var out: [String] = []
        for c in cameras where !out.contains(c.maker) { out.append(c.maker) }
        return out
    }

    static let myLenses = "mine"
    static let lensSets: [LensSet] = [
        LensSet(id: "common", name: "Primes", focals: [12, 14, 16, 18, 21, 24, 28, 32, 35, 40, 50, 65, 75, 85, 100, 135, 200]),
        // arri.com, prime lenses data sheet
        LensSet(id: "signature", name: "ARRI Signature Prime", focals: [12, 15, 18, 21, 25, 29, 35, 40, 47, 58, 75, 95, 125, 150, 200, 280]),
        LensSet(id: "master", name: "ARRI/ZEISS Master Prime", focals: [12, 14, 16, 18, 21, 25, 27, 32, 35, 40, 50, 65, 75, 100, 135, 150]),
        LensSet(id: "ultra", name: "ARRI/ZEISS Ultra Prime", focals: [8, 12, 14, 16, 20, 24, 28, 32, 40, 50, 65, 85, 100, 135, 180]),
        LensSet(id: "ultra16", name: "ARRI/ZEISS Ultra 16", focals: [6, 8, 9.5, 12, 14, 18, 25, 35, 50]),
        // zeiss.com, technical data
        LensSet(id: "supreme", name: "ZEISS Supreme Prime", focals: [15, 18, 21, 25, 29, 35, 40, 50, 65, 85, 100, 135, 150, 200]),
        // keslowcamera.com, Cooke S4 and S4/i
        LensSet(id: "s4", name: "Cooke S4/i", focals: [12, 14, 16, 18, 21, 25, 27, 32, 35, 40, 50, 65, 75, 100, 135, 150, 180, 300]),
    ]

    static let squeezes: [Double] = [1, 1.33, 1.5, 1.6, 1.8, 2]
    static let extenders: [Double] = [0.71, 1, 1.4, 2]
    // 0 is the whole sensor
    static let ratios: [(name: String, value: Double)] = [
        ("Sensor", 0), ("2.39", 2.39), ("2.35", 2.35), ("2.20", 2.2), ("2.00", 2), ("1.85", 1.85), ("16:9", 16.0 / 9), ("1.66", 1.66),
        ("3:2", 1.5), ("4:3", 4.0 / 3), ("1:1", 1), ("4:5", 0.8), ("9:16", 9.0 / 16)]
}

func mm(_ v: Double) -> String { v == v.rounded() ? String(Int(v)) : String(format: "%g", (v * 100).rounded() / 100) }
