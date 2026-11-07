import Capacitor
import UIKit

/// The Capacitor bridge with K.'s own native plugins registered.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AuthPlugin())
        bridge?.registerPluginInstance(GooglePlugin())
    }
}
