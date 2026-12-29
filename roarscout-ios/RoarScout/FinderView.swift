import AVFoundation
import Photos
import SwiftUI

struct Preview: UIViewRepresentable {
    let camera: Camera
    final class Box: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var preview: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
        weak var camera: Camera?
        // which way is up is only known once the layer is on the screen
        override func didMoveToWindow() { super.didMoveToWindow(); if window != nil { camera?.attach(preview) } }
    }
    func makeUIView(context: Context) -> Box {
        let v = Box()
        v.preview.session = camera.session
        v.preview.videoGravity = .resize   // its box is given the picture's own shape
        v.camera = camera
        return v
    }
    func updateUIView(_ v: Box, context: Context) {}
}

// everything outside the frame, darkened
struct Outside: Shape {
    let hole: CGSize
    func path(in r: CGRect) -> Path {
        var p = Path(r)
        p.addRect(CGRect(x: r.midX - hole.width / 2, y: r.midY - hole.height / 2, width: hole.width, height: hole.height))
        return p
    }
}
struct Thirds: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        for k in [1.0 / 3, 2.0 / 3] {
            p.move(to: CGPoint(x: r.minX + r.width * k, y: r.minY)); p.addLine(to: CGPoint(x: r.minX + r.width * k, y: r.maxY))
            p.move(to: CGPoint(x: r.minX, y: r.minY + r.height * k)); p.addLine(to: CGPoint(x: r.maxX, y: r.minY + r.height * k))
        }
        return p
    }
}
struct Cross: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.midX - 11, y: r.midY)); p.addLine(to: CGPoint(x: r.midX + 11, y: r.midY))
        p.move(to: CGPoint(x: r.midX, y: r.midY - 11)); p.addLine(to: CGPoint(x: r.midX, y: r.midY + 11))
        return p
    }
}

enum Page: String, Identifiable { case camera, lens, frame, settings, shots; var id: String { rawValue } }

struct FinderView: View {
    @EnvironmentObject var finder: Finder
    @EnvironmentObject var shots: Shots
    @EnvironmentObject var camera: Camera
    @EnvironmentObject var level: Level
    @State private var page: Page?
    @State private var upright = true
    @State private var pinchFrom: Double?
    @State private var focusAt: CGPoint?
    @State private var flash = false
    @State private var trouble: String?

    var body: some View {
        GeometryReader { g in
            let tall = g.size.height > g.size.width
            Group { if tall { tallLayout } else { wideLayout } }
                .onChange(of: tall, initial: true) { _, t in upright = t; aim() }
        }
        .background(Color.black.ignoresSafeArea())
        .statusBarHidden()
        .persistentSystemOverlays(.hidden)
        .onChange(of: finder.s) { aim() }
        .onChange(of: camera.state) { aim() }
        .sheet(item: $page) { p in
            switch p {
            case .camera: CameraPage()
            case .lens: LensPage()
            case .frame: FramePage()
            case .settings: SettingsPage()
            case .shots: ShotsPage()
            }
        }
        .alert(trouble ?? "", isPresented: Binding(get: { trouble != nil }, set: { if !$0 { trouble = nil } })) { Button("OK", role: .cancel) {} }
        .task { await demo() }
    }

    private func aim() { camera.aim(finder.target, frame: finder.frame, portrait: upright, factors: finder.s.factors) }

    // MARK: the two ways to hold it

    private var tallLayout: some View {
        VStack(spacing: 12) {
            HStack(spacing: 8) { cameraPill; Spacer(minLength: 0); framePill }.padding(.horizontal, 16).zIndex(1)
            stage.zIndex(0)
            facts.zIndex(1)
            lensStrip.zIndex(1)
            HStack {
                shotsButton.frame(maxWidth: .infinity)
                shutter
                HStack(spacing: 10) { lockButton; settingsButton }.frame(maxWidth: .infinity)
            }
            .padding(.horizontal, 12).zIndex(1)
        }
        .padding(.vertical, 8)
    }
    private var wideLayout: some View {
        HStack(spacing: 10) {
            VStack(spacing: 8) {
                stage.zIndex(0)
                HStack(spacing: 8) { cameraPill; lensStrip; framePill }.zIndex(1)
            }
            VStack(spacing: 10) {
                settingsButton
                Spacer(minLength: 0)
                shutter
                Spacer(minLength: 0)
                HStack(spacing: 6) { lockButton; shotsButton }
            }
            .frame(width: 104).zIndex(1)
        }
        .overlay(alignment: .topLeading) { facts.padding(.leading, 4) }
        .padding(.vertical, 8)
    }

    // MARK: the picture

    private var stage: some View {
        GeometryReader { g in
            let t = finder.target, f = finder.frame
            let k = min(g.size.width * 0.93 / t.w, g.size.height * 0.93 / t.h)
            let mid = CGPoint(x: g.size.width / 2, y: g.size.height / 2)
            let pic = CGSize(width: camera.live.w * k, height: camera.live.h * k)
            let sensor = CGSize(width: t.w * k, height: t.h * k)
            let frame = CGSize(width: f.w * k, height: f.h * k)
            ZStack {
                Group {
                    if let d = camera.demo { Image(uiImage: d).resizable() }
                    else if camera.state == .ready { Preview(camera: camera) }
                    else { Color.black }
                }
                .frame(width: pic.width, height: pic.height).position(mid)
                Group {
                    Outside(hole: sensor).fill(.black.opacity(finder.s.shade), style: FillStyle(eoFill: true)).frame(width: 3000, height: 3000).position(mid)
                    if f != t {
                        Outside(hole: frame).fill(.black.opacity(0.45), style: FillStyle(eoFill: true)).frame(width: sensor.width, height: sensor.height).position(mid)
                        Rectangle().stroke(.white.opacity(0.35), lineWidth: 1).frame(width: sensor.width, height: sensor.height).position(mid)
                    }
                    ZStack {
                        if finder.s.thirds { Thirds().stroke(.white.opacity(0.4), lineWidth: 0.7) }
                        if finder.s.safe { Rectangle().stroke(.white.opacity(0.45), style: StrokeStyle(lineWidth: 1, dash: [5, 4])).frame(width: frame.width * 0.9, height: frame.height * 0.9) }
                        if finder.s.cross { Cross().stroke(.white.opacity(0.8), lineWidth: 1) }
                        Rectangle().stroke(.white, lineWidth: 1.5)
                        if flash { Color.black }
                    }
                    .frame(width: frame.width, height: frame.height).position(mid)
                }
                .allowsHitTesting(false)
                if let p = focusAt {
                    RoundedRectangle(cornerRadius: 6).stroke(Color.yellow, lineWidth: 1.5).frame(width: 64, height: 64).position(p).allowsHitTesting(false)
                }
                if !camera.covers {
                    note(L("Wider than the phone sees", "Πιο ευρύ απ' όσο βλέπει το κινητό")).position(x: mid.x, y: mid.y + frame.height / 2 - 22)
                }
                if camera.state == .denied { denied.position(mid) }
                if camera.state == .none { note(L("No camera here", "Δεν βρέθηκε κάμερα")).position(mid) }
            }
            .contentShape(Rectangle())
            .gesture(SpatialTapGesture().onEnded { v in
                focusAt = v.location
                camera.focus(at: CGPoint(x: v.location.x - mid.x + pic.width / 2, y: v.location.y - mid.y + pic.height / 2))
                let p = v.location
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { if focusAt == p { focusAt = nil } }
            })
            .simultaneousGesture(MagnifyGesture()
                .onChanged { v in
                    let from = pinchFrom ?? finder.s.focal
                    pinchFrom = from
                    let n = min(max((from * v.magnification).rounded(), 6), 400)
                    if n != finder.s.focal { finder.s.focal = n; UISelectionFeedbackGenerator().selectionChanged() }
                }
                .onEnded { _ in pinchFrom = nil })
        }
    }
    private func note(_ t: String) -> some View {
        Text(t).font(.system(size: 13, weight: .semibold)).foregroundStyle(.white).padding(.horizontal, 12).padding(.vertical, 7)
            .background(Capsule().fill(Theme.red.opacity(0.9))).fixedSize().allowsHitTesting(false)
    }
    private var denied: some View {
        VStack(spacing: 14) {
            Text(L("RoarScout needs the camera to show the frame.", "Το RoarScout χρειάζεται την κάμερα για να δείξει το κάδρο."))
                .font(.system(size: 16)).multilineTextAlignment(.center).foregroundStyle(Theme.text).frame(maxWidth: 260)
            Button { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } } label: { Label(L("Open Settings", "Ρυθμίσεις"), systemImage: "gearshape.fill") }
                .buttonStyle(PillGlass(on: true))
        }
    }

    // MARK: pieces

    private var cameraPill: some View {
        Button { page = .camera } label: { Label("\(finder.cameraName) · \(finder.modeName)", systemImage: "video.fill") }.buttonStyle(PillGlass())
            .frame(maxWidth: upright ? .infinity : 210, alignment: .leading)
    }
    private var framePill: some View {
        Button { page = .frame } label: { Label(finder.ratioName, systemImage: finder.s.vertical ? "rectangle.portrait.fill" : "rectangle.fill") }
            .buttonStyle(PillGlass()).fixedSize()
    }
    private var facts: some View {
        HStack(spacing: 10) {
            Text(finder.lensLine).foregroundStyle(Theme.text).fontWeight(.bold)
            Text(String(format: "%.1f°", Optics.degrees(finder.frame.w)))
            Text("FF \(Int(Optics.fullFrame(finder.frame).rounded())) mm")
            if level.known {
                Label(String(format: "%+.0f°", level.tilt), systemImage: "arrow.up.and.down")
                Label(String(format: "%+.1f°", level.roll), systemImage: "level.fill").foregroundStyle(abs(level.roll) < 0.6 ? Color.green : Theme.muted)
            }
        }
        .labelStyle(Tight())
        .font(.system(size: 13, weight: .medium)).monospacedDigit().foregroundStyle(Theme.muted).lineLimit(1)
        .padding(.horizontal, 12).padding(.vertical, 6)
        .background(Capsule().fill(.black.opacity(0.55)))
        .allowsHitTesting(false)
    }
    private struct Tight: LabelStyle {
        func makeBody(configuration: Configuration) -> some View { HStack(spacing: 3) { configuration.icon.font(.system(size: 10)); configuration.title } }
    }
    private var lensStrip: some View {
        HStack(spacing: 6) {
            Button { page = .lens } label: { Image(systemName: "camera.aperture") }.buttonStyle(RoundGlass(size: 44)).accessibilityLabel(L("Lenses", "Φακοί"))
            ScrollViewReader { r in
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(finder.focals, id: \.self) { f in
                            Button { finder.s.focal = f; tick() } label: { Text(mm(f)).monospacedDigit().frame(minWidth: 18) }
                                .buttonStyle(PillGlass(on: f == finder.s.focal)).id(f)
                        }
                    }
                }
                .onChange(of: finder.s.focal, initial: true) { _, f in withAnimation(.easeOut(duration: 0.2)) { r.scrollTo(f, anchor: .center) } }
                .onChange(of: upright) { r.scrollTo(finder.s.focal, anchor: .center) }
            }
        }
        .padding(.leading, upright ? 16 : 0)
    }
    private var shutter: some View {
        Button(action: shoot) { EmptyView() }.buttonStyle(Shutter()).disabled(camera.state != .ready || camera.busy).accessibilityLabel(L("Take the shot", "Λήψη"))
    }
    private var shotsButton: some View {
        Button { page = .shots } label: {
            if let s = shots.here.last, let t = shots.thumb(s) { Image(uiImage: t).resizable().scaledToFill().frame(width: 48, height: 48).clipShape(Circle()) }
            else { Image(systemName: "square.grid.2x2.fill") }
        }
        .buttonStyle(RoundGlass()).accessibilityLabel(L("Shots", "Πλάνα"))
    }
    private var lockButton: some View {
        Button { camera.toggleLock(); tick() } label: { Image(systemName: camera.locked ? "lock.fill" : "lock.open.fill") }
            .buttonStyle(RoundGlass(on: camera.locked)).accessibilityLabel(L("Lock focus and light", "Κλείδωμα εστίασης και φωτός"))
    }
    private var settingsButton: some View {
        Button { page = .settings } label: { Image(systemName: "gearshape.fill") }.buttonStyle(RoundGlass()).accessibilityLabel(L("Settings", "Ρυθμίσεις"))
    }

    // MARK: the shot

    private func shoot() {
        tick(.medium)
        let live = camera.live, t = finder.target
        let shot = Shot(project: shots.current, camera: finder.cameraName, mode: finder.modeName, lens: finder.lensLine, ratio: finder.ratioName,
                        sensorView: t, frameView: finder.frame, tilt: level.known ? level.tilt : nil)
        let name = shots.project.name, keep = finder.s.toPhotos
        camera.shoot { photo in
            guard let photo else { trouble = L("The shot was not taken. Try again.", "Η λήψη δεν έγινε. Δοκίμασε ξανά."); return }
            flash = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.09) { flash = false }
            let clean = Paper.cut(photo, covers: live, to: t)
            guard shots.add(shot, clean) else { trouble = L("The shot could not be saved. Is the phone full?", "Το πλάνο δεν αποθηκεύτηκε. Μήπως γέμισε το κινητό;"); return }
            if keep {
                let card = Paper.card(shot, clean, project: name)
                PHPhotoLibrary.requestAuthorization(for: .addOnly) { a in
                    guard a == .authorized || a == .limited else {
                        return DispatchQueue.main.async { trouble = L("Saved here, but Photos is not allowed. Allow it in Settings.", "Σώθηκε εδώ, αλλά δεν επιτρέπεται η πρόσβαση στις Φωτογραφίες. Άνοιξέ την από τις Ρυθμίσεις.") }
                    }
                    PHPhotoLibrary.shared().performChanges({ PHAssetChangeRequest.creationRequestForAsset(from: card) }) { ok, _ in
                        if !ok { DispatchQueue.main.async { trouble = L("Saved here, but not in Photos.", "Σώθηκε εδώ, αλλά όχι στις Φωτογραφίες.") } }
                    }
                }
            }
        }
    }

    // for the screenshots
    private func demo() async {
        guard let p = Demo.page else { return }
        finder.s = Setup()
        try? await Task.sleep(for: .seconds(1))
        if p == "wide" || p == "ana", let w = UIApplication.shared.connectedScenes.first as? UIWindowScene {
            w.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight))
        }
        if p == "ana" { finder.s.camera = "minilf"; finder.s.mode = "2.8K LF 1:1"; finder.s.squeeze = 2; finder.s.focal = 50; finder.s.thirds = true }
        if p == "ultra" { finder.s.focal = 8 }
        if p == "vertical" { finder.s.focal = 28; finder.s.vertical = true; finder.s.ratio = 9.0 / 16 }
        if p == "shots" || p == "pdf" {
            for (f, r, n) in [(25.0, 2.39, "1A"), (35, 2.39, "1B"), (50, 1.85, "2"), (75, 2.39, "3A"), (100, 1.85, "3B")] where shots.here.count < 5 {
                finder.s.focal = f; finder.s.ratio = r
                try? await Task.sleep(for: .milliseconds(500))
                shoot()
                try? await Task.sleep(for: .milliseconds(300))
                if var s = shots.here.last { s.title = L("Scene ", "Σκηνή ") + n; s.note = L("Dolly in to the mirror", "Dolly in προς τον καθρέφτη"); shots.update(s) }
            }
            if p == "pdf", let s = shots.here.first, let i = shots.picture(s) {
                if let u = Paper.pdf(shots.here, project: shots.project.name, picture: { shots.picture($0) }) {
                    try? Data(contentsOf: u).write(to: URL.documentsDirectory.appending(path: "shotlist.pdf"))
                }
                try? Paper.card(s, i, project: shots.project.name).jpegData(compressionQuality: 0.9)?.write(to: URL.documentsDirectory.appending(path: "card.jpg"))
            }
        }
        page = Page(rawValue: p)
    }
}
