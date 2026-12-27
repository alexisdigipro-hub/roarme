// The app's main screen: Capacitor's own, plus the two of RoarMe's plugins the mail needs (mobile/ios-app: RoarAuth, the
// sign-in with Apple and Google, and RoarBadge, the number on the icon). .github/workflows/mail-ios.yml puts this class in
// Main.storyboard in place of CAPBridgeViewController.
import UIKit
import Capacitor

class MailViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(RoarBadgePlugin())
        bridge?.registerPluginInstance(RoarAuthPlugin())
    }
}
