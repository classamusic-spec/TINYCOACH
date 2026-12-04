import Capacitor
import UIKit

/// Capacitor's web view controller plus the app's own local plugin (batch b7: the widget's data and the share sheet,
/// TinyCoachNativePlugin). Installed plugins from node_modules register themselves; a plugin in the app's own target
/// is registered here, before the page loads. Used by SceneDelegate and Main.storyboard.
class TinyCoachBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(TinyCoachNativePlugin())
    }
}
