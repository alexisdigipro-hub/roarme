// Choosing the app's icon from inside the app (Alex, 25 Dec 2026): Settings > Appearance > App Icon (src/appIcon.jsx).
// The pictures are mobile/icons, made into icon sets by .github/workflows/ios.yml; '' is the usual icon.
import UIKit
import Capacitor

@objc(RoarIconPlugin)
public class RoarIconPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RoarIconPlugin"
    public let jsName = "RoarIcon"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
    ]

    @objc func get(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["can": UIApplication.shared.supportsAlternateIcons, "name": UIApplication.shared.alternateIconName ?? ""])
        }
    }

    @objc func set(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? ""
        DispatchQueue.main.async {
            UIApplication.shared.setAlternateIconName(name.isEmpty ? nil : name) { error in
                if let error = error { call.reject(error.localizedDescription) } else { call.resolve() }
            }
        }
    }
}
