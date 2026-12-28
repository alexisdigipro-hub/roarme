// An open Roary inside the iPhone app (Alex, 27 Dec 2026: "the phone should not let the other one take a screenshot, and
// both are told if someone tries"; src/roaryOpen.jsx). The photo or the video is drawn inside the layer iOS keeps out of
// screenshots and screen recordings (a secure text field's own), so what is taken comes out black. Apple has no public way
// to do this: where that layer is not found, the Roary still opens, without the cover. That a screenshot or a recording
// happened is Apple's own notice, and "shot" answers it to the page, which tells the chat.
// show({ data, video, flip, secs }) resolves when it has closed; shot() resolves with { what: "shot" | "rec" }, or {} at the end.
import UIKit
import AVFoundation
import Capacitor

@objc(RoarShieldPlugin)
public class RoarShieldPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RoarShieldPlugin"
    public let jsName = "RoarShield"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cover", returnType: CAPPluginReturnPromise),
    ]
    private var asked: CAPPluginCall?

    // cover({ on, dark }): with a passcode on, our mark lies over the chats as the app steps back, so the app switcher does not
    // show them (Alex, 28 Dec 2026; src/lock.jsx says when)
    private var covers = false
    private var coverDark = false
    private var coverView: UIView?

    override public func load() {
        let hear = NotificationCenter.default
        hear.addObserver(self, selector: #selector(putCover), name: UIApplication.willResignActiveNotification, object: nil)
        hear.addObserver(self, selector: #selector(liftCover), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    @objc func cover(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        let dark = call.getBool("dark") ?? false
        DispatchQueue.main.async {
            self.covers = on
            self.coverDark = dark
            call.resolve()
        }
    }

    @objc private func putCover() {
        guard covers, coverView == nil, let window = bridge?.viewController?.view.window else { return }
        let v = RoarCoverView(frame: window.bounds)
        v.dress(dark: coverDark)
        v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        window.addSubview(v)
        coverView = v
    }

    // a moment later, so the lock is up before the chats could be seen
    @objc private func liftCover() {
        guard let v = coverView else { return }
        coverView = nil
        UIView.animate(withDuration: 0.18, delay: 0.15, options: [], animations: { v.alpha = 0 }, completion: { _ in v.removeFromSuperview() })
    }

    @objc func shot(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.asked?.resolve([:])
            self.asked = call
        }
    }

    private func tell(_ what: String?) {
        guard let call = asked else { return }
        asked = nil
        call.resolve(what.map { ["what": $0] } ?? [:])
    }

    @objc func show(_ call: CAPPluginCall) {
        guard let text = call.getString("data"), let data = Data(base64Encoded: text) else { call.reject("no picture"); return }
        let video = call.getBool("video") ?? false
        let flip = call.getBool("flip") ?? false
        let secs = call.getDouble("secs") ?? 15
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController, host.presentedViewController == nil else {
                self.tell(nil)
                call.reject("busy")
                return
            }
            let view = RoarShieldView(data: data, video: video, flip: flip, secs: secs)
            view.onShot = { [weak self] what in self?.tell(what) }
            view.onEnd = { [weak self] in
                self?.tell(nil)
                call.resolve()
            }
            view.modalPresentationStyle = .overFullScreen
            view.modalTransitionStyle = .crossDissolve
            host.present(view, animated: true)
        }
    }
}

// our mark, five bars, alone on the lock's own colour
final class RoarCoverView: UIView {
    private let bars = CAShapeLayer()

    func dress(dark: Bool) {
        backgroundColor = dark ? UIColor(red: 0.08, green: 0.085, blue: 0.1, alpha: 1) : UIColor(red: 0.905, green: 0.93, blue: 0.965, alpha: 1)
        bars.fillColor = (dark ? UIColor.white : UIColor(red: 0.09, green: 0.1, blue: 0.12, alpha: 1)).cgColor
        let path = UIBezierPath()
        for (x, y) in [(-489, -279), (-289, -488), (-92, -349), (104, -272), (304, -481)] {
            path.append(UIBezierPath(roundedRect: CGRect(x: x, y: y, width: 192, height: 754), cornerRadius: 18))
        }
        path.apply(CGAffineTransform(rotationAngle: -23.6 * .pi / 180))
        path.apply(CGAffineTransform(scaleX: 104.0 / 1290.0, y: 104.0 / 1290.0))
        bars.path = path.cgPath
        layer.addSublayer(bars)
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        bars.position = CGPoint(x: bounds.midX, y: bounds.midY)
        CATransaction.commit()
    }
}

final class RoarShieldView: UIViewController {
    var onShot: ((String) -> Void)?
    var onEnd: (() -> Void)?
    private let data: Data
    private let video: Bool
    private let flip: Bool
    private let secs: Double
    private let cover = UITextField()
    private let stage = UIView()
    private var player: AVQueuePlayer?
    private var looper: AVPlayerLooper?
    private var layer: AVPlayerLayer?
    private var file: URL?
    private let rimBack = CAShapeLayer()
    private let rim = CAShapeLayer()
    private let count = UILabel()
    private var timer: Timer?
    private var began: CFTimeInterval = 0
    private var ended = false
    private var watching: [NSObjectProtocol] = []

    init(data: Data, video: Bool, flip: Bool, secs: Double) {
        self.data = data
        self.video = video
        self.flip = flip
        self.secs = secs
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("not from a storyboard") }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        // the field's own drawing layer is what iOS leaves out of a screenshot: the picture goes inside it
        cover.isSecureTextEntry = true
        cover.isUserInteractionEnabled = false
        if let safe = cover.subviews.first(where: { String(describing: type(of: $0)).contains("Canvas") }) ?? cover.subviews.first {
            safe.subviews.forEach { $0.removeFromSuperview() }
            safe.removeFromSuperview()
            safe.isUserInteractionEnabled = false
            fill(safe, in: view)
            fill(stage, in: safe)
        } else {
            fill(stage, in: view)
        }
        stage.backgroundColor = .black
        stage.clipsToBounds = true
        if video { startVideo() } else { startPhoto() }

        for (l, a) in [(rimBack, 0.25), (rim, 1.0)] {
            l.fillColor = nil
            l.strokeColor = UIColor(white: 1, alpha: a).cgColor
            l.lineWidth = 5
            l.lineCap = .round
            view.layer.addSublayer(l)
        }
        count.font = .systemFont(ofSize: 150, weight: .black)
        count.textColor = .white
        count.textAlignment = .center
        count.layer.shadowOpacity = 0.35
        count.layer.shadowRadius = 15
        count.layer.shadowOffset = .zero
        count.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(count)

        let x = UIButton(type: .system)
        x.setImage(UIImage(systemName: "xmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 17, weight: .bold)), for: .normal)
        x.tintColor = .white
        x.backgroundColor = UIColor(white: 0, alpha: 0.45)
        x.layer.cornerRadius = 22
        x.accessibilityLabel = "Close"
        x.addTarget(self, action: #selector(close), for: .touchUpInside)
        x.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(x)
        NSLayoutConstraint.activate([
            x.widthAnchor.constraint(equalToConstant: 44),
            x.heightAnchor.constraint(equalToConstant: 44),
            x.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 20),
            x.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 14),
            count.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            count.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -60),
        ])

        let hear = NotificationCenter.default
        watching = [
            hear.addObserver(forName: UIApplication.userDidTakeScreenshotNotification, object: nil, queue: .main) { [weak self] _ in self?.onShot?("shot") },
            hear.addObserver(forName: UIScreen.capturedDidChangeNotification, object: nil, queue: .main) { [weak self] _ in self?.recorded() },
            hear.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.close() },
        ]
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard timer == nil, !ended else { return }
        began = CACurrentMediaTime()
        let run = CABasicAnimation(keyPath: "strokeEnd")
        run.fromValue = 1
        run.toValue = 0
        run.duration = secs
        run.fillMode = .forwards
        run.isRemovedOnCompletion = false
        rim.add(run, forKey: "run")
        player?.play()
        recorded()
        timer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in self?.tick() }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        layer?.frame = stage.bounds
        let round: CGFloat = view.safeAreaInsets.bottom > 0 ? 50 : 4
        let path = UIBezierPath(roundedRect: view.bounds.insetBy(dx: 3, dy: 3), cornerRadius: round).cgPath
        rimBack.path = path
        rim.path = path
    }

    private func fill(_ v: UIView, in box: UIView) {
        v.translatesAutoresizingMaskIntoConstraints = false
        box.addSubview(v)
        NSLayoutConstraint.activate([
            v.leadingAnchor.constraint(equalTo: box.leadingAnchor),
            v.trailingAnchor.constraint(equalTo: box.trailingAnchor),
            v.topAnchor.constraint(equalTo: box.topAnchor),
            v.bottomAnchor.constraint(equalTo: box.bottomAnchor),
        ])
    }

    // a picture taken upright fills the screen; one from a computer or a turned phone is shown whole
    private func fills(_ size: CGSize) -> Bool {
        let me = UIScreen.main.bounds.size
        guard size.width > 0, size.height > 0, me.height > 0 else { return false }
        return abs(log((size.width / size.height) / (me.width / me.height))) < 0.4
    }

    private func startPhoto() {
        let image = UIImage(data: data)
        let v = UIImageView(image: image)
        v.contentMode = fills(image?.size ?? .zero) ? .scaleAspectFill : .scaleAspectFit
        if flip { v.transform = CGAffineTransform(scaleX: -1, y: 1) }
        fill(v, in: stage)
    }

    private func startVideo() {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".mp4")
        guard (try? data.write(to: url, options: .completeFileProtection)) != nil else { return }
        file = url
        let item = AVPlayerItem(url: url)
        let q = AVQueuePlayer()
        q.preventsDisplaySleepDuringVideoPlayback = true
        looper = AVPlayerLooper(player: q, templateItem: item)
        let l = AVPlayerLayer(player: q)
        var size = CGSize.zero
        if let track = item.asset.tracks(withMediaType: .video).first {
            let r = CGRect(origin: .zero, size: track.naturalSize).applying(track.preferredTransform)
            size = CGSize(width: abs(r.width), height: abs(r.height))
        }
        l.videoGravity = fills(size) ? .resizeAspectFill : .resizeAspect
        if flip { l.setAffineTransform(CGAffineTransform(scaleX: -1, y: 1)) }
        stage.layer.addSublayer(l)
        layer = l
        player = q
    }

    private func recorded() {
        // a second screen (AirPlay, a cable) also counts as captured: only a recording is told
        if UIScreen.main.isCaptured && UIScreen.screens.count == 1 { onShot?("rec") }
    }

    private func tick() {
        let left = secs - (CACurrentMediaTime() - began)
        if left <= 0 { close(); return }
        let n = Int(left.rounded(.up))
        let word = n <= 3 ? String(n) : ""
        guard count.text != word else { return }
        count.text = word
        guard !word.isEmpty, !UIAccessibility.isReduceMotionEnabled else { return }
        count.transform = CGAffineTransform(scaleX: 1.35, y: 1.35)
        UIView.animate(withDuration: 0.3) { self.count.transform = .identity }
    }

    @objc private func close() {
        guard !ended else { return }
        ended = true
        timer?.invalidate()
        player?.pause()
        looper?.disableLooping()
        watching.forEach { NotificationCenter.default.removeObserver($0) }
        watching = []
        if let file { try? FileManager.default.removeItem(at: file) }
        let done = onEnd
        if presentingViewController != nil { dismiss(animated: true) { done?() } } else { done?() }
    }
}
