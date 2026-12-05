// The Files app straight away for sound (Alex, 5 Dec 2026: the attach sheet's Audio offered Photo Library and Take
// Video, since the web view's own file picker shows them for any audio input). RoarFiles.pick { kind: 'audio',
// multiple } opens the document picker for sound files only and answers { paths: [...] } (copies in the app's
// temporary folder, read by the page through convertFileSrc), { cancelled: true } when closed.
import UIKit
import UniformTypeIdentifiers
import Capacitor

@objc(RoarFilesPlugin)
public class RoarFilesPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "RoarFilesPlugin"
    public let jsName = "RoarFiles"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
    ]
    private var pending: CAPPluginCall?

    @objc func pick(_ call: CAPPluginCall) {
        let multiple = call.getBool("multiple") ?? true
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("no view"); return }
            self.pending = call
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.audio], asCopy: true)
            picker.allowsMultipleSelection = multiple
            picker.delegate = self
            vc.present(picker, animated: true)
        }
    }

    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let call = pending else { return }
        pending = nil
        let tmp = FileManager.default.temporaryDirectory
        var paths: [String] = []
        for u in urls {
            let dest = tmp.appendingPathComponent(UUID().uuidString + "-" + u.lastPathComponent)
            do {
                if FileManager.default.fileExists(atPath: dest.path) { try FileManager.default.removeItem(at: dest) }
                try FileManager.default.copyItem(at: u, to: dest)
                paths.append(dest.path)
            } catch {
                paths.append(u.path)
            }
        }
        call.resolve(["paths": paths])
    }

    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pending?.resolve(["cancelled": true])
        pending = nil
    }
}
