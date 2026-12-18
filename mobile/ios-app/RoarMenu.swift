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
    static var done = Set<String>()
    // canPerformAction answers no while off, on the class itself only (never UIResponder's, shared by every view);
    // WKContentView asks its WKWebView, so both are covered (build 291 showed the menu with WKContentView alone)
    static func patch(_ cls: AnyClass) {
        let name = NSStringFromClass(cls)
        guard !done.contains(name) else { return }
        done.insert(name)
        let sel = #selector(UIResponder.canPerformAction(_:withSender:))
        guard let m = class_getInstanceMethod(cls, sel) else { return }
        typealias Orig = @convention(c) (AnyObject, Selector, Selector, Any?) -> Bool
        let orig = unsafeBitCast(method_getImplementation(m), to: Orig.self)
        let block: @convention(block) (AnyObject, Selector, Any?) -> Bool = { obj, action, sender in
            if RoarMenu.off { return false }
            return orig(obj, sel, action, sender)
        }
        let imp = imp_implementationWithBlock(block)
        if !class_addMethod(cls, sel, imp, method_getTypeEncoding(m)) { method_setImplementation(m, imp) }
    }
    // AutoFill and Writing Tools do not ask canPerformAction (Alex, 13 Dec 2026: a capsule with those two still came up
    // over the writing box): while off, the content view hands its edit menu interaction an empty menu, which iOS
    // does not show, and AutoFill is taken out of whatever menu is still built
    static func patchMenu(_ cls: AnyClass) {
        let name = "menu:" + NSStringFromClass(cls)
        guard !done.contains(name) else { return }
        done.insert(name)
        if #available(iOS 16.0, *) {
            let sel = NSSelectorFromString("editMenuInteraction:menuForConfiguration:suggestedActions:")
            if let m = class_getInstanceMethod(cls, sel) {
                typealias Orig = @convention(c) (AnyObject, Selector, AnyObject, AnyObject, NSArray) -> UIMenu?
                let orig = unsafeBitCast(method_getImplementation(m), to: Orig.self)
                let block: @convention(block) (AnyObject, AnyObject, AnyObject, NSArray) -> UIMenu? = { obj, inter, conf, acts in
                    if RoarMenu.off { return UIMenu(children: []) }
                    return orig(obj, sel, inter, conf, acts)
                }
                let imp = imp_implementationWithBlock(block)
                if !class_addMethod(cls, sel, imp, method_getTypeEncoding(m)) { method_setImplementation(m, imp) }
            }
        }
        if #available(iOS 17.0, *) {
            let sel = #selector(UIResponder.buildMenu(with:))
            if let m = class_getInstanceMethod(cls, sel) {
                typealias Orig = @convention(c) (AnyObject, Selector, UIMenuBuilder) -> Void
                let orig = unsafeBitCast(method_getImplementation(m), to: Orig.self)
                let block: @convention(block) (AnyObject, UIMenuBuilder) -> Void = { obj, builder in
                    orig(obj, sel, builder)
                    if RoarMenu.off { builder.remove(menu: .autoFill) }
                }
                let imp = imp_implementationWithBlock(block)
                if !class_addMethod(cls, sel, imp, method_getTypeEncoding(m)) { method_setImplementation(m, imp) }
            }
        }
    }
    static func install(_ web: WKWebView?) {
        if let c = NSClassFromString("WKContentView") { patch(c); patchMenu(c) }
        if let w = web { patch(object_getClass(w)!) }
    }
    // whatever edit menu is up goes at once (iOS 16 and later: the content view's UIEditMenuInteraction)
    static func dismiss(_ web: WKWebView?) {
        if #available(iOS 16.0, *) {
            guard let web = web else { return }
            var stack: [UIView] = [web]
            while let v = stack.popLast() {
                for i in v.interactions { if let e = i as? UIEditMenuInteraction { e.dismissMenu() } }
                stack.append(contentsOf: v.subviews)
            }
        } else {
            UIMenuController.shared.hideMenu()
        }
    }
}

@objc(RoarMenuPlugin)
public class RoarMenuPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RoarMenuPlugin"
    public let jsName = "RoarMenu"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hide", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "copy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "paste", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "spell", returnType: CAPPluginReturnPromise),
    ]

    @objc func set(_ call: CAPPluginCall) {
        let off = call.getBool("off") ?? false
        DispatchQueue.main.async {
            RoarMenu.install(self.bridge?.webView)
            RoarMenu.off = off
            if off { RoarMenu.dismiss(self.bridge?.webView) }
            call.resolve()
        }
    }

    @objc func hide(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            RoarMenu.install(self.bridge?.webView)
            if RoarMenu.off { RoarMenu.dismiss(self.bridge?.webView) }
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

    // the right spellings of one word, from the iPhone's own dictionary (Alex, 18 Dec 2026: "when you hold a word with the
    // red line, it should give the corrected one"): Greek and Cyrillic words in their own language, the rest in the
    // person's own languages; a word right in any of those is right. Nothing leaves the phone.
    @objc func spell(_ call: CAPPluginCall) {
        let word = call.getString("word") ?? ""
        DispatchQueue.main.async {
            let ns = word as NSString
            let none: [String: Any] = ["wrong": false, "guesses": [String]()]
            guard ns.length > 1, ns.length < 60 else { call.resolve(none); return }
            let have = UITextChecker.availableLanguages
            func pick(_ p: String) -> String? { have.first { $0.lowercased().hasPrefix(p) } }
            let greek = word.unicodeScalars.contains { (0x0370...0x03FF).contains($0.value) || (0x1F00...0x1FFF).contains($0.value) }
            let cyr = word.unicodeScalars.contains { (0x0400...0x04FF).contains($0.value) }
            var langs: [String] = []
            if greek { if let l = pick("el") { langs = [l] } }
            else if cyr { if let l = pick("ru") { langs = [l] } }
            else {
                for l in Locale.preferredLanguages {
                    let code = String(l.prefix(2)).lowercased()
                    if code == "el" || code == "ru" { continue }
                    if let f = pick(code), !langs.contains(f) { langs.append(f) }
                }
                if langs.isEmpty, let f = pick("en") { langs = [f] }
            }
            guard !langs.isEmpty else { call.resolve(none); return }
            let ch = UITextChecker()
            let all = NSRange(location: 0, length: ns.length)
            var guesses: [String] = []
            for l in langs {
                let r = ch.rangeOfMisspelledWord(in: word, range: all, startingAt: 0, wrap: false, language: l)
                if r.location == NSNotFound { call.resolve(none); return }
                if guesses.isEmpty { guesses = ch.guesses(forWordRange: all, in: word, language: l) ?? [] }
            }
            call.resolve(["wrong": true, "guesses": Array(guesses.prefix(3))])
        }
    }
}
