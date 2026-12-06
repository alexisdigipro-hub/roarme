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
        RoarCallCenter.soundOnSilent()
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            RoarCallCenter.soundOnSilent()
        }
    }

    // RoarMe's sounds (Send, a message arriving, the ring in the app) play even with the silent switch on (Alex, 6 Dec):
    // playback mixed with others, so music playing elsewhere goes on. A call's own session (WebRTC, CallKit) takes over
    // while it lasts; this is set again whenever RoarMe comes to the front and when a call's audio ends.
    static func soundOnSilent() {
        let s = AVAudioSession.sharedInstance()
        if s.category == .playAndRecord { return }
        try? s.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? s.setActive(true, options: [])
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
        report(uuid, name: (d["name"] as? String) ?? "RoarMe", video: video) { _ in completion() }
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

    // answered in RoarMe's own screen: CallKit marks it answered, so Recents keeps it as a call that was taken
    func answered(_ id: String) -> Bool {
        guard let uuid = UUID(uuidString: id), shown[uuid] == false else { return false }
        controller.request(CXTransaction(action: CXAnswerCallAction(call: uuid))) { _ in }
        return true
    }

    // a call made from RoarMe goes through CallKit too, so it is in Recents as an outgoing call
    func outgoing(_ id: String, name: String, video: Bool) {
        guard let uuid = UUID(uuidString: id), shown[uuid] == nil else { return }
        let a = CXStartCallAction(call: uuid, handle: CXHandle(type: .generic, value: name))
        a.isVideo = video
        shown[uuid] = true
        controller.request(CXTransaction(action: a)) { err in
            if err != nil { DispatchQueue.main.async { self.shown[uuid] = nil }; return }
            let u = CXCallUpdate()
            u.remoteHandle = CXHandle(type: .generic, value: name)
            u.localizedCallerName = name
            u.hasVideo = video
            u.supportsHolding = false
            u.supportsGrouping = false
            u.supportsUngrouping = false
            u.supportsDTMF = false
            self.provider.reportCall(with: uuid, updated: u)
        }
    }
    func connected(_ id: String) {
        guard let uuid = UUID(uuidString: id), shown[uuid] != nil else { return }
        provider.reportOutgoingCall(with: uuid, connectedAt: Date())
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
        provider.reportOutgoingCall(with: action.callUUID, startedConnectingAt: Date())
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
        CAPPluginMethod(name: "outgoing", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "connected", returnType: CAPPluginReturnPromise),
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
            let s = AVAudioSession.sharedInstance()
            if s.category != .playAndRecord {
                try? s.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetooth, .allowBluetoothA2DP])
                try? s.setActive(true, options: [])
            }
            do { try s.overrideOutputAudioPort(on ? .speaker : .none); call.resolve(["on": on]) }
            catch { call.reject("The speaker could not be changed") }
        }
    }

    @objc func answered(_ call: CAPPluginCall) {
        let id = call.getString("callId") ?? ""
        DispatchQueue.main.async { call.resolve(["ok": RoarCallCenter.shared.answered(id)]) }
    }
    @objc func outgoing(_ call: CAPPluginCall) {
        let id = call.getString("callId") ?? "", name = call.getString("name") ?? "RoarMe", video = call.getBool("video") ?? false
        DispatchQueue.main.async { RoarCallCenter.shared.outgoing(id, name: name, video: video); call.resolve() }
    }
    @objc func connected(_ call: CAPPluginCall) {
        let id = call.getString("callId") ?? ""
        DispatchQueue.main.async { RoarCallCenter.shared.connected(id); call.resolve() }
    }

    @objc func end(_ call: CAPPluginCall) {
        let id = call.getString("callId") ?? ""
        DispatchQueue.main.async { RoarCallCenter.shared.end(id); call.resolve() }
    }
}
