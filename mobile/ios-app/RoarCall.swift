// A RoarMe call rings as the Phone app's does (Alex, 30 Nov: "the call does not ring; make it like a phone call"):
// Apple's VoIP push (PushKit) wakes the app even when it is closed or the phone is locked, and CallKit shows the call
// over the lock screen with RoarMe's ring, Answer and Decline. roar-push sends the push (topic <bundle>.voip) with
// { callId, name, video } for a new call and { callId, cancel } when the caller gives up; this side tells the page
// (plugin RoarCall: events token, answer, decline, hangup, mute; methods token, ready, end) and the page answers the
// call through its own LiveKit / WebRTC, as when it rings inside RoarMe.
// Apple asks every VoIP push to show a call at once (or it stops waking the app), so a cancel for a call this phone no
// longer shows is shown and ended in the same moment.
import UIKit
import PushKit
import CallKit
import Intents
import AVFoundation
import AudioToolbox
import Capacitor

final class RoarCallCenter: NSObject, PKPushRegistryDelegate, CXProviderDelegate {
    static let shared = RoarCallCenter()
    weak var plugin: RoarCallPlugin?
    private var registry: PKPushRegistry?
    let provider: CXProvider
    let controller = CXCallController()
    private(set) var token: String = ""
    private var shown: [UUID: Bool] = [:] // the calls on screen, true once answered
    private var waiting: [(String, [String: Any])] = [] // told before the page was there

    override init() {
        let cfg: CXProviderConfiguration
        if #available(iOS 14.0, *) { cfg = CXProviderConfiguration() } else { cfg = CXProviderConfiguration(localizedName: "RoarMe") }
        cfg.supportsVideo = true
        cfg.maximumCallGroups = 1
        cfg.maximumCallsPerCallGroup = 1
        cfg.supportedHandleTypes = [.generic]
        // every RoarMe call, voice or video, in and out, is kept in the Phone app's Recents (Alex, 6 Dec 2026)
        cfg.includesCallsInRecents = true
        // no ringtoneSound: CallKit rings with the iPhone's own ringtone, the one chosen in Settings > Sounds (Alex, 30 Nov)
        provider = CXProvider(configuration: cfg)
        super.init()
        provider.setDelegate(self, queue: nil)
    }

    // called at launch (AppDelegate) so a push that wakes a closed app finds someone listening
    func start() {
        guard registry == nil else { return }
        let r = PKPushRegistry(queue: .main)
        r.delegate = self
        r.desiredPushTypes = [.voIP]
        registry = r
        RoarCallCenter.keepSounds()
        RoarCallCenter.soundOnSilent()
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            RoarCallCenter.soundOnSilent()
        }
    }

    // RoarMe's sounds (Send, a message arriving, the ring in the app) play even with the silent switch on (Alex, 6 Dec):
    // playback mixed with others, so music playing elsewhere goes on. A call's own session (WebRTC, CallKit) takes over
    // while it lasts; this is set again whenever RoarMe comes to the front and when a call's audio ends.
    static var callAudio = false // a call is on: its session is left alone
    static var wantSpeaker = false // the loudspeaker chosen in the call screen; otherwise the earpiece (or Bluetooth)
    private static var watching = false
    // a call's sound for talking: microphone and earpiece (Bluetooth when connected), the loudspeaker only when chosen
    // (Alex, 6 Dec 2026: "it should not be on the loudspeaker straight away"). WebKit can move the sound when the
    // microphone starts, so every route change during a call puts it back where it was chosen.
    @discardableResult static func talkRoute() -> Bool {
        let s = AVAudioSession.sharedInstance()
        if s.category != .playAndRecord || s.mode != .voiceChat {
            try? s.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetooth, .allowBluetoothA2DP])
        }
        try? s.setActive(true, options: [])
        if !watching {
            watching = true
            NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { n in
                guard RoarCallCenter.callAudio else { return }
                let reason = (n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt).flatMap { AVAudioSession.RouteChangeReason(rawValue: $0) }
                if reason == .override { return }
                let out = AVAudioSession.sharedInstance().currentRoute.outputs.first?.portType
                let want = RoarCallCenter.wantSpeaker
                if (!want && out == .builtInSpeaker) || (want && out == .builtInReceiver) { RoarCallCenter.talkRoute() }
            }
        }
        do { try s.overrideOutputAudioPort(wantSpeaker ? .speaker : .none); return true } catch { return false }
    }
    static func soundOnSilent() {
        if callAudio { return }
        let s = AVAudioSession.sharedInstance()
        if s.category == .playAndRecord { return }
        try? s.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? s.setActive(true, options: [])
    }

    // the message sounds also in Library/Sounds, where iOS looks first for a notification's sound (Alex, 28 Dec 2026: a
    // message came with the iPhone's own sound in place of the roar): that folder stays as it is through an update
    static func keepSounds() {
        DispatchQueue.global(qos: .utility).async {
            let fm = FileManager.default
            guard let lib = fm.urls(for: .libraryDirectory, in: .userDomainMask).first else { return }
            let dir = lib.appendingPathComponent("Sounds", isDirectory: true)
            try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
            for src in Bundle.main.urls(forResourcesWithExtension: "wav", subdirectory: nil) ?? [] {
                let dst = dir.appendingPathComponent(src.lastPathComponent)
                if fm.contentsEqual(atPath: src.path, andPath: dst.path) { continue }
                try? fm.removeItem(at: dst)
                try? fm.copyItem(at: src, to: dst)
            }
        }
    }

    func send(_ name: String, _ data: [String: Any]) {
        if let p = plugin { p.emit(name, data) } else { waiting.append((name, data)) }
    }
    func attach(_ p: RoarCallPlugin) {
        plugin = p
        let w = waiting
        waiting = []
        for (n, d) in w { p.emit(n, d) }
    }

    // ---- PushKit ----
    func pushRegistry(_ registry: PKPushRegistry, didUpdate credentials: PKPushCredentials, for type: PKPushType) {
        token = credentials.token.map { String(format: "%02x", $0) }.joined()
        send("token", ["token": token])
    }
    func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) { token = "" }

    func pushRegistry(_ registry: PKPushRegistry, didReceiveIncomingPushWith payload: PKPushPayload, for type: PKPushType, completion: @escaping () -> Void) {
        let d = payload.dictionaryPayload
        let id = (d["callId"] as? String) ?? ""
        let uuid = UUID(uuidString: id) ?? UUID()
        if (d["cancel"] as? Bool) == true || (d["cancel"] as? Int) == 1 {
            if shown[uuid] != nil {
                provider.reportCall(with: uuid, endedAt: nil, reason: .remoteEnded)
                shown[uuid] = nil
                completion()
                return
            }
            report(uuid, name: (d["name"] as? String) ?? "RoarMe", video: false) { ok in
                if ok { self.provider.reportCall(with: uuid, endedAt: nil, reason: .remoteEnded); self.shown[uuid] = nil }
                completion()
            }
            return
        }
        let video = (d["video"] as? Bool) ?? ((d["video"] as? Int) == 1)
        // with RoarMe open on screen the call is shown by RoarMe itself (its own screen with Message and Remind Me, Alex,
        // 6 Dec 2026), so Apple's call banner is put away the moment it is reported (Apple asks every VoIP push to be
        // reported); with RoarMe in the background or the phone locked, Apple's screen rings as before
        let inFront = UIApplication.shared.applicationState == .active && plugin != nil
        report(uuid, name: (d["name"] as? String) ?? "RoarMe", video: video) { ok in
            if ok && inFront {
                self.provider.reportCall(with: uuid, endedAt: nil, reason: .answeredElsewhere)
                self.shown[uuid] = nil
            }
            completion()
        }
        // nobody answered in 45 s: the call is put away (the caller's side gives up at about the same time)
        DispatchQueue.main.asyncAfter(deadline: .now() + 45) {
            if self.shown[uuid] == false {
                self.provider.reportCall(with: uuid, endedAt: nil, reason: .unanswered)
                self.shown[uuid] = nil
            }
        }
    }

    private func report(_ uuid: UUID, name: String, video: Bool, done: @escaping (Bool) -> Void) {
        let u = CXCallUpdate()
        u.remoteHandle = CXHandle(type: .generic, value: name)
        u.localizedCallerName = name
        u.hasVideo = video
        u.supportsHolding = false
        u.supportsGrouping = false
        u.supportsUngrouping = false
        u.supportsDTMF = false
        shown[uuid] = false
        provider.reportNewIncomingCall(with: uuid, update: u) { err in
            if err != nil { self.shown[uuid] = nil }
            done(err == nil)
        }
    }

    // the page ended the call (hung up, declined in RoarMe, the other side left): CallKit lets it go quietly
    func end(_ id: String) {
        guard let uuid = UUID(uuidString: id), shown[uuid] != nil else { return }
        provider.reportCall(with: uuid, endedAt: nil, reason: .remoteEnded)
        shown[uuid] = nil
    }

    // answered in RoarMe's own screen: CallKit's ring goes as answered elsewhere, so CallKit never holds the iPhone's
    // sound while the page's call goes on (Alex, 6 Dec 2026: "the sound is not heard")
    func answered(_ id: String) -> Bool {
        guard let uuid = UUID(uuidString: id), shown[uuid] == false else { return false }
        provider.reportCall(with: uuid, endedAt: nil, reason: .answeredElsewhere)
        shown[uuid] = nil
        return true
    }

    // a call made from RoarMe is written into the Phone app's Recents once it is over, with when it started and when
    // it connected: started, connected and ended in one moment, so CallKit holds nothing while the call goes on
    private var logs: [UUID: (start: Date, connected: Date?)] = [:]
    func log(_ id: String, name: String, video: Bool, started: Date, connected: Date?) {
        guard let uuid = UUID(uuidString: id), shown[uuid] == nil, logs[uuid] == nil else { return }
        logs[uuid] = (started, connected)
        let a = CXStartCallAction(call: uuid, handle: CXHandle(type: .generic, value: name))
        a.isVideo = video
        controller.request(CXTransaction(action: a)) { err in
            DispatchQueue.main.async {
                guard let l = self.logs.removeValue(forKey: uuid) else { return }
                if err != nil { return }
                let u = CXCallUpdate()
                u.remoteHandle = CXHandle(type: .generic, value: name)
                u.localizedCallerName = name
                u.hasVideo = video
                self.provider.reportCall(with: uuid, updated: u)
                if let c = l.connected { self.provider.reportOutgoingCall(with: uuid, connectedAt: c) }
                self.provider.reportCall(with: uuid, endedAt: Date(), reason: l.connected == nil ? .unanswered : .remoteEnded)
            }
        }
    }

    // a tap on a RoarMe call in the Phone app's Recents opens RoarMe with an INStartCallIntent (Alex, 6 Dec 2026: "I tap
    // it and it does not call back"): the call's handle (the name it was shown under) goes to the page, which finds the
    // person and calls them, voice or video as the row was
    func redial(_ activity: NSUserActivity) -> Bool {
        guard let i = activity.interaction?.intent as? INStartCallIntent,
              let h = i.contacts?.first?.personHandle?.value, !h.isEmpty else { return false }
        send("redial", ["handle": h, "video": i.callCapability == .videoCall])
        return true
    }

    // ---- CallKit ----
    func provider(_ provider: CXProvider, perform action: CXStartCallAction) {
        provider.reportOutgoingCall(with: action.callUUID, startedConnectingAt: logs[action.callUUID]?.start ?? Date())
        action.fulfill()
    }
    func providerDidReset(_ provider: CXProvider) { shown.removeAll() }
    func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { RoarCallCenter.soundOnSilent() }
    }

    func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
        shown[action.callUUID] = true
        send("answer", ["callId": action.callUUID.uuidString.lowercased()])
        action.fulfill()
    }

    func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
        let was = shown[action.callUUID] ?? false
        shown[action.callUUID] = nil
        send(was ? "hangup" : "decline", ["callId": action.callUUID.uuidString.lowercased()])
        action.fulfill()
    }

    func provider(_ provider: CXProvider, perform action: CXSetMutedCallAction) {
        send("mute", ["callId": action.callUUID.uuidString.lowercased(), "muted": action.isMuted])
        action.fulfill()
    }
}

@objc(RoarCallPlugin)
public class RoarCallPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RoarCallPlugin"
    public let jsName = "RoarCall"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "token", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ready", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "speaker", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "answered", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "log", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "audio", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "arrived", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        RoarCallCenter.shared.start()
    }

    func emit(_ name: String, _ data: [String: Any]) {
        notifyListeners(name, data: data, retainUntilConsumed: true)
    }

    @objc func token(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["token": RoarCallCenter.shared.token]) }
    }

    // the page is listening: what happened before it was there (an answer on the lock screen) comes now
    @objc func ready(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            RoarCallCenter.shared.attach(self)
            call.resolve(["token": RoarCallCenter.shared.token])
        }
    }

    // Speaker in RoarMe's own call screen (Alex, 6 Dec 2026): the sound to the loudspeaker or back to the earpiece
    @objc func speaker(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            RoarCallCenter.wantSpeaker = on
            if RoarCallCenter.talkRoute() { call.resolve(["on": on]) } else { call.reject("The speaker could not be changed") }
        }
    }

    @objc func answered(_ call: CAPPluginCall) {
        let id = call.getString("callId") ?? ""
        DispatchQueue.main.async { call.resolve(["ok": RoarCallCenter.shared.answered(id)]) }
    }
    @objc func log(_ call: CAPPluginCall) {
        let id = call.getString("callId") ?? "", name = call.getString("name") ?? "RoarMe", video = call.getBool("video") ?? false
        let started = Date(timeIntervalSince1970: (call.getDouble("started") ?? Date().timeIntervalSince1970 * 1000) / 1000)
        let c = call.getDouble("connected") ?? 0
        DispatchQueue.main.async {
            RoarCallCenter.shared.log(id, name: name, video: video, started: started, connected: c > 0 ? Date(timeIntervalSince1970: c / 1000) : nil)
            call.resolve()
        }
    }
    // a call's sound (Alex, 6 Dec 2026: "the sound is not heard"): while a call is on, the session is set for talking
    // (microphone and earpiece, Bluetooth) and nothing else touches it; after it, RoarMe's sounds play on silent again
    @objc func audio(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            RoarCallCenter.callAudio = on
            if on {
                RoarCallCenter.talkRoute()
            } else {
                RoarCallCenter.wantSpeaker = false
                try? AVAudioSession.sharedInstance().overrideOutputAudioPort(.none)
                RoarCallCenter.soundOnSilent()
            }
            call.resolve()
        }
    }

    // a message arrived while RoarMe is open (Alex, 28 Dec 2026): the phone's own alert, so it is heard with the ring on and
    // felt with the silent switch, as Messages. The sounds are the notifications' own files (mobile/sounds); with no file
    // for it (the iPhone's own) it only buzzes, and the page plays its own.
    private static var alerts: [String: SystemSoundID] = [:]
    @objc func arrived(_ call: CAPPluginCall) {
        let kind = (call.getString("sound") ?? "glass").filter { $0.isLetter }
        DispatchQueue.main.async {
            var sound = RoarCallPlugin.alerts[kind] ?? 0
            if sound == 0, let url = Bundle.main.url(forResource: kind, withExtension: "wav"),
               AudioServicesCreateSystemSoundID(url as CFURL, &sound) == kAudioServicesNoError {
                RoarCallPlugin.alerts[kind] = sound
            }
            if sound != 0 { AudioServicesPlayAlertSound(sound) } else { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) }
            call.resolve(["played": sound != 0])
        }
    }

    @objc func end(_ call: CAPPluginCall) {
        let id = call.getString("callId") ?? ""
        DispatchQueue.main.async { RoarCallCenter.shared.end(id); call.resolve() }
    }
}
