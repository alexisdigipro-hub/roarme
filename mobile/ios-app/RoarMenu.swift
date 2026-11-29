// RoarMe's own Cut / Copy / Paste over the writing box (Alex, 29 Nov: "drop the iPhone's menu and show our own, where we
// want it"). While the page says so (RoarMenu.set { off: true }, the writing box has the cursor) the web view's own edit
// menu asks for nothing (WKContentView canPerformAction answers no), so it never shows; copy and paste go through the
// phone's pasteboard here (paste asks the person once, as iOS does for every app).
import UIKit
import WebKit
import Capacitor
import ObjectiveC

enum RoarMenu {
    static var off = false
    static var done = false
    static func install() {
        guard !done, let cls = NSClassFromString("WKContentView") else { return }
        done = true
        let sel = #selector(UIResponder.canPerformAction(_:withSender:))
        guard let m = class_getInstanceMethod(cls, sel) else { return }
        typealias Orig = @convention(c) (AnyObject, Selector, Selector, Any?) -> Bool
        let orig = unsafeBitCast(method_getImplementation(m), to: Orig.self)
        let block: @convention(block) (AnyObject, Selector, Any?) -> Bool = { obj, action, sender in
            if RoarMenu.off { return false }
            return orig(obj, sel, action, sender)
        }
        let imp = imp_implementationWithBlock(block)
        // WKContentView's own method only: UIResponder's, shared by every view, is never touched
        if !class_addMethod(cls, sel, imp, method_getTypeEncoding(m)) { method_setImplementation(m, imp) }
    }
}

@objc(RoarMenuPlugin)
public class RoarMenuPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RoarMenuPlugin"
    public let jsName = "RoarMenu"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "copy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "paste", returnType: CAPPluginReturnPromise),
    ]

    @objc func set(_ call: CAPPluginCall) {
        let off = call.getBool("off") ?? false
        DispatchQueue.main.async {
            RoarMenu.install()
            RoarMenu.off = off
            if off {
                if #available(iOS 16.0, *) {} else { UIMenuController.shared.hideMenu() }
            }
            call.resolve()
        }
    }

    @objc func copy(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        DispatchQueue.main.async { UIPasteboard.general.string = text; call.resolve() }
    }

    @objc func paste(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["text": UIPasteboard.general.string ?? ""]) }
    }
}
