// The tap of the menu (Alex, 2 Jan 2027: "RoarTransfer's is nicer, a little stronger, when you change the menu"): the very one
// RoarTransfer's bar gives (transfer-ios, Glass.tap(.soft)). Capacitor's Haptics has light, medium and heavy, never soft.
// src/lib.js menuTap() calls it.
import UIKit
import Capacitor

@objc(RoarTapPlugin)
public class RoarTapPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RoarTapPlugin"
    public let jsName = "RoarTap"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "soft", returnType: CAPPluginReturnPromise),
    ]

    @objc func soft(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIImpactFeedbackGenerator(style: .soft).impactOccurred()
            call.resolve()
        }
    }
}
