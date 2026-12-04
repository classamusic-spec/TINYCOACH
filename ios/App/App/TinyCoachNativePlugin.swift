import Capacitor
import UIKit
import WidgetKit

/// The app's own plugin (batch b7), `TinyCoachNative` on the web side (src/native/tinyCoachPlugin.ts). Registered by
/// TinyCoachBridgeViewController. It does what no installed plugin does:
/// - the widget's data in the App Group (ios/App/Shared/WidgetShared.swift): the snapshot the app writes, and the
///   check-ins the widget's button saved for the app;
/// - the system share sheet for a file the person made (a postcard), for src/native/shareImage.ts.
/// Nothing leaves the phone unless the person picks somewhere to send it in the share sheet.
@objc(TinyCoachNativePlugin)
public class TinyCoachNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TinyCoachNativePlugin"
    public let jsName = "TinyCoachNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "writeSnapshot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readSnapshot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readPending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearPending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "eraseWidget", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareFile", returnType: CAPPluginReturnPromise)
    ]

    /// A shared file is at most this big (a postcard is about 1.5 MB).
    private static let maxShareBytes = 25 * 1024 * 1024

    // MARK: - The widget

    /// Save the snapshot the widget shows (`json`; null removes it), then let the widget redraw.
    @objc func writeSnapshot(_ call: CAPPluginCall) {
        guard TinyCoachShared.snapshotURL != nil else {
            call.resolve(["written": false]) // no App Group in this build: there is no widget to tell
            return
        }
        do {
            try SnapshotFile.write(call.getString("json"))
        } catch {
            call.reject("The widget’s snapshot could not be saved.", nil, error)
            return
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve(["written": true])
    }

    @objc func readSnapshot(_ call: CAPPluginCall) {
        if let json = SnapshotFile.readText() {
            call.resolve(["json": json])
        } else {
            call.resolve(["json": NSNull()])
        }
    }

    /// The widget's check-ins waiting for the app.
    @objc func readPending(_ call: CAPPluginCall) {
        let checks: [[String: Any]] = PendingChecks.all().map {
            ["id": $0.id, "habitId": $0.habitId, "day": $0.day, "tiny": $0.tiny, "at": $0.at]
        }
        call.resolve(["checks": checks])
    }

    /// Forget check-ins the app has applied (or can't use).
    @objc func clearPending(_ call: CAPPluginCall) {
        let ids = (call.getArray("ids") ?? []).compactMap { $0 as? String }
        PendingChecks.remove(ids: ids)
        call.resolve()
    }

    /// Delete all data: the widget's snapshot and its waiting check-ins go, and the widget shows its empty face.
    @objc func eraseWidget(_ call: CAPPluginCall) {
        WidgetData.eraseAll()
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    // MARK: - The share sheet

    /// The system share sheet for one file (`data` in base64). Resolves `result`: "shared", "saved" (Save Image),
    /// "cancelled" or "failed". The temporary copy is deleted when the sheet closes.
    @objc func shareFile(_ call: CAPPluginCall) {
        guard let base64 = call.getString("data"), let data = Data(base64Encoded: base64), !data.isEmpty,
              data.count <= Self.maxShareBytes else {
            call.resolve(["result": "failed"])
            return
        }
        let name = Self.safeFileName(call.getString("fileName") ?? "")
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("share-\(UUID().uuidString)", isDirectory: true)
        let file = folder.appendingPathComponent(name)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try data.write(to: file, options: .atomic)
        } catch {
            call.resolve(["result": "failed"])
            return
        }
        let text = call.getString("text")
        DispatchQueue.main.async { [weak self] in
            guard let host = self?.bridge?.viewController else {
                try? FileManager.default.removeItem(at: folder)
                call.resolve(["result": "failed"])
                return
            }
            var items: [Any] = [file]
            if let text, !text.isEmpty { items.append(text) }
            let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
            var answered = false
            sheet.completionWithItemsHandler = { activity, completed, _, error in
                guard !answered else { return }
                answered = true
                try? FileManager.default.removeItem(at: folder)
                if error != nil {
                    call.resolve(["result": "failed"])
                } else if !completed {
                    call.resolve(["result": "cancelled"])
                } else if activity == .saveToCameraRoll {
                    call.resolve(["result": "saved"])
                } else {
                    call.resolve(["result": "shared"])
                }
            }
            // iPad: the sheet is a popover from the bottom middle of the screen.
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = host.view
                popover.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.maxY - 1, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            (host.presentedViewController ?? host).present(sheet, animated: true)
        }
    }

    /// A plain file name with an extension (no folders: the name only ever names the temporary copy).
    static func safeFileName(_ raw: String) -> String {
        let banned = CharacterSet(charactersIn: "/\\:?%*|\"<>").union(.controlCharacters).union(.newlines)
        var name = raw.components(separatedBy: banned).joined(separator: " ").trimmingCharacters(in: .whitespaces)
        if name.hasPrefix(".") { name = String(name.drop(while: { $0 == "." })) }
        if name.isEmpty { name = "Tiny Coach.png" }
        if !name.contains(".") { name += ".png" }
        return String(name.prefix(120))
    }
}
