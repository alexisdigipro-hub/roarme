import AVFoundation
import CoreMotion
import UIKit

// The phone's own cameras. Each back lens is used by itself (never the "triple" one that changes lens on its own), so
// the angle of what is on the screen is always known: iOS gives it for each lens (videoFieldOfView).
final class Camera: NSObject, ObservableObject {
    struct Lens {
        let id: String
        let name: String
        let device: AVCaptureDevice?
        var degrees: Double
    }
    enum State { case starting, ready, denied, none }

    @Published private(set) var state: State = .starting
    @Published private(set) var live = Extent(w: 1, h: 0.75)   // what the picture on the screen covers now
    @Published private(set) var lensID = ""
    @Published private(set) var covers = true
    @Published private(set) var locked = false
    @Published private(set) var busy = false
    @Published var bias: Float = 0 { didSet { setBias() } }

    let session = AVCaptureSession()
    private(set) var lenses: [Lens] = []
    private(set) var demo: UIImage?
    private let queue = DispatchQueue(label: "roarscout.camera")
    private let output = AVCapturePhotoOutput()
    private var input: AVCaptureDeviceInput?
    private weak var layer: AVCaptureVideoPreviewLayer?
    private var rotation: AVCaptureDevice.RotationCoordinator?
    private var watch: NSKeyValueObservation?
    private var angle: CGFloat = 90
    private var switching = false
    private var last: (target: Extent, frame: Extent, portrait: Bool, factors: [String: Double])?
    private var done: ((UIImage?) -> Void)?

    var lensName: String { lenses.first { $0.id == lensID }?.name ?? "" }

    // MARK: start and stop

    func start() {
        guard state == .starting || state == .denied else { return resume() }
        let found = AVCaptureDevice.DiscoverySession(deviceTypes: [.builtInUltraWideCamera, .builtInWideAngleCamera, .builtInTelephotoCamera],
                                                     mediaType: .video, position: .back).devices
        guard !found.isEmpty else { return startDemo() }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: open(found)
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { ok in
                DispatchQueue.main.async { if ok { self.open(found) } else { self.state = .denied } }
            }
        default: state = .denied
        }
    }

    // a phone without a camera (the simulator): a still stands in, for the screenshots
    private func startDemo() {
        guard let url = Bundle.main.url(forResource: "demo", withExtension: "jpg"), let img = UIImage(contentsOfFile: url.path) else { state = .none; return }
        demo = img
        lenses = [Lens(id: "u", name: L("Ultra wide", "Υπερευρυγώνιος"), device: nil, degrees: 105),
                  Lens(id: "w", name: L("Main", "Κύριος"), device: nil, degrees: 70),
                  Lens(id: "t", name: L("Tele", "Τηλεφακός"), device: nil, degrees: 17)]
        state = .ready
        if let l = last { aim(l.target, frame: l.frame, portrait: l.portrait, factors: l.factors) }
    }

    private func open(_ found: [AVCaptureDevice]) {
        guard state != .ready else { return }   // the answer to the question and the app coming to the front both lead here
        lenses = found.map { d in
            let name = d.deviceType == .builtInUltraWideCamera ? L("Ultra wide", "Υπερευρυγώνιος")
                : d.deviceType == .builtInTelephotoCamera ? L("Tele", "Τηλεφακός") : L("Main", "Κύριος")
            // before a lens is on: its widest 4:3 format, the one the photo preset takes
            let whole = d.formats.filter {
                let s = CMVideoFormatDescriptionGetDimensions($0.formatDescription)
                return s.height > 0 && abs(Double(s.width) / Double(s.height) - 4.0 / 3) < 0.02
            }
            let deg = whole.map { Self.degrees(d, $0) }.max() ?? Self.degrees(d, d.activeFormat)
            return Lens(id: d.deviceType.rawValue, name: name, device: d, degrees: deg)
        }
        state = .ready
        if let l = last { aim(l.target, frame: l.frame, portrait: l.portrait, factors: l.factors) }
        queue.async { if !self.session.isRunning { self.session.startRunning() } }
    }

    func resume() { if demo == nil, state == .ready { queue.async { if !self.session.isRunning { self.session.startRunning() } } } }
    func pause() { if demo == nil { queue.async { if self.session.isRunning { self.session.stopRunning() } } } }

    private static func degrees(_ d: AVCaptureDevice, _ f: AVCaptureDevice.Format) -> Double {
        var v = Double(f.videoFieldOfView)
        if d.isGeometricDistortionCorrectionSupported, d.isGeometricDistortionCorrectionEnabled, f.geometricDistortionCorrectedVideoFieldOfView > 0 {
            v = Double(f.geometricDistortionCorrectedVideoFieldOfView)
        }
        // some 48 megapixel phones gave the main lens half its width (Apple forums 714978: 39.3 where it is about 70)
        if d.deviceType == .builtInWideAngleCamera, v < 50 { v = Optics.degrees(2 * Optics.span(v)) }
        return v
    }

    // MARK: the right lens and zoom for a frame

    func aim(_ target: Extent, frame: Extent, portrait: Bool, factors: [String: Double]) {
        last = (target, frame, portrait, factors)
        guard state == .ready, !switching else { return }
        let views = lenses.map { Optics.phone(degrees: $0.degrees, factor: factors[$0.id] ?? 1, portrait: portrait) }
        guard let best = Optics.pick(views, for: target, frame: frame) else { return }
        let lens = lenses[best.index]
        if covers != best.covers { covers = best.covers }
        if let demo {
            lensID = lens.id
            live = Extent(w: 2.5, h: 2.5 * demo.size.height / demo.size.width)
            return
        }
        guard let device = lens.device else { return }
        if lens.id != lensID { return change(to: lens, device) }
        let z = Optics.zoom(lens: views[best.index], target: target, most: Double(min(device.maxAvailableVideoZoomFactor, 12)))
        let now = views[best.index].times(1 / z)
        queue.async {
            guard (try? device.lockForConfiguration()) != nil else { return }
            device.videoZoomFactor = CGFloat(z)
            device.unlockForConfiguration()
        }
        if live != now { live = now }
    }

    private func change(to lens: Lens, _ device: AVCaptureDevice) {
        switching = true
        queue.async {
            self.session.beginConfiguration()
            self.session.sessionPreset = .photo
            let old = self.input
            if let old { self.session.removeInput(old) }
            var ok = false
            if let new = try? AVCaptureDeviceInput(device: device), self.session.canAddInput(new) {
                self.session.addInput(new); self.input = new; ok = true
            } else if let old, self.session.canAddInput(old) { self.session.addInput(old) }
            if !self.session.outputs.contains(self.output), self.session.canAddOutput(self.output) { self.session.addOutput(self.output) }
            self.session.commitConfiguration()
            let deg = Self.degrees(device, device.activeFormat)
            if ok, (try? device.lockForConfiguration()) != nil {
                if device.isFocusModeSupported(.continuousAutoFocus) { device.focusMode = .continuousAutoFocus }
                if device.isExposureModeSupported(.continuousAutoExposure) { device.exposureMode = .continuousAutoExposure }
                if device.isWhiteBalanceModeSupported(.continuousAutoWhiteBalance) { device.whiteBalanceMode = .continuousAutoWhiteBalance }
                device.unlockForConfiguration()
            }
            DispatchQueue.main.async {
                self.switching = false
                guard ok else { self.lenses.removeAll { $0.id == lens.id }; return self.again() }   // a lens that will not open is left out
                self.lensID = lens.id
                self.locked = false
                if let i = self.lenses.firstIndex(where: { $0.id == lens.id }) { self.lenses[i].degrees = deg }
                self.follow(device)
                self.setBias()
                self.again()
            }
        }
    }
    private func again() { if let l = last { aim(l.target, frame: l.frame, portrait: l.portrait, factors: l.factors) } }

    // MARK: the picture upright

    func attach(_ l: AVCaptureVideoPreviewLayer) {
        layer = l
        if let d = lenses.first(where: { $0.id == lensID })?.device { follow(d) }
    }
    private func follow(_ d: AVCaptureDevice) {
        let r = AVCaptureDevice.RotationCoordinator(device: d, previewLayer: layer)
        rotation = r
        turn(r.videoRotationAngleForHorizonLevelPreview)
        watch = r.observe(\.videoRotationAngleForHorizonLevelPreview, options: [.new]) { [weak self] _, c in
            if let v = c.newValue { DispatchQueue.main.async { self?.turn(v) } }
        }
    }
    private func turn(_ a: CGFloat) {
        angle = a
        if let c = layer?.connection, c.isVideoRotationAngleSupported(a) { c.videoRotationAngle = a }
    }

    // MARK: focus and light

    func focus(at p: CGPoint) {   // a point on the preview layer
        guard let d = input?.device, let l = layer else { return }
        let q = l.captureDevicePointConverted(fromLayerPoint: p)
        guard (0...1).contains(q.x), (0...1).contains(q.y) else { return }
        locked = false
        queue.async {
            guard (try? d.lockForConfiguration()) != nil else { return }
            if d.isFocusPointOfInterestSupported, d.isFocusModeSupported(.autoFocus) { d.focusPointOfInterest = q; d.focusMode = .autoFocus }
            if d.isExposurePointOfInterestSupported, d.isExposureModeSupported(.continuousAutoExposure) { d.exposurePointOfInterest = q; d.exposureMode = .continuousAutoExposure }
            if d.isWhiteBalanceModeSupported(.continuousAutoWhiteBalance) { d.whiteBalanceMode = .continuousAutoWhiteBalance }
            d.unlockForConfiguration()
        }
    }
    func toggleLock() {
        locked.toggle()
        guard let d = input?.device else { return }
        let on = locked
        queue.async {
            guard (try? d.lockForConfiguration()) != nil else { return }
            let f: AVCaptureDevice.FocusMode = on ? .locked : .continuousAutoFocus
            let e: AVCaptureDevice.ExposureMode = on ? .locked : .continuousAutoExposure
            let w: AVCaptureDevice.WhiteBalanceMode = on ? .locked : .continuousAutoWhiteBalance
            if d.isFocusModeSupported(f) { d.focusMode = f }
            if d.isExposureModeSupported(e) { d.exposureMode = e }
            if d.isWhiteBalanceModeSupported(w) { d.whiteBalanceMode = w }
            d.unlockForConfiguration()
        }
    }
    private func setBias() {
        guard let d = input?.device else { return }
        let b = min(max(bias, d.minExposureTargetBias), d.maxExposureTargetBias)
        queue.async {
            guard (try? d.lockForConfiguration()) != nil else { return }
            d.setExposureTargetBias(b, completionHandler: nil)
            d.unlockForConfiguration()
        }
    }

    // MARK: a photo of everything the picture covers now

    func shoot(_ then: @escaping (UIImage?) -> Void) {
        if let demo { return then(demo) }
        guard state == .ready, !busy, !switching, !lensID.isEmpty else { return then(nil) }
        busy = true
        done = then
        let a = angle
        queue.async {
            guard self.session.isRunning, let c = self.output.connection(with: .video), c.isActive else {
                return DispatchQueue.main.async { self.finish(nil) }
            }
            if c.isVideoRotationAngleSupported(a) { c.videoRotationAngle = a }
            self.output.capturePhoto(with: AVCapturePhotoSettings(), delegate: self)
        }
    }
    private func finish(_ i: UIImage?) {
        busy = false
        let d = done
        done = nil
        d?(i)
    }
}

extension Camera: AVCapturePhotoCaptureDelegate {
    func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
        let img = error == nil ? photo.fileDataRepresentation().flatMap { UIImage(data: $0) } : nil
        DispatchQueue.main.async { self.finish(img) }
    }
}

// how the phone leans: up or down, and off the level
final class Level: ObservableObject {
    @Published private(set) var tilt = 0.0
    @Published private(set) var roll = 0.0
    @Published private(set) var known = false
    private let mm = CMMotionManager()
    func start() {
        guard mm.isDeviceMotionAvailable, !mm.isDeviceMotionActive else { return }
        mm.deviceMotionUpdateInterval = 0.1
        mm.startDeviceMotionUpdates(to: .main) { [weak self] m, _ in
            guard let self, let g = m?.gravity else { return }
            let t = (asin(min(max(g.z, -1), 1)) * 180 / .pi).rounded()
            var r = self.roll
            if abs(g.z) < 0.9 {   // pointing straight up or down there is no horizon
                let a = atan2(g.x, -g.y) * 180 / .pi
                r = ((a - (a / 90).rounded() * 90) * 2).rounded() / 2
            }
            if !self.known { self.known = true }
            if t != self.tilt { self.tilt = t }
            if r != self.roll { self.roll = r }
        }
    }
    func stop() { mm.stopDeviceMotionUpdates() }
}
