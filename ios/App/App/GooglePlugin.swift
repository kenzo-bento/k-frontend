import AuthenticationServices
import Capacitor
import UIKit

/// Connecting Google Calendar from the app.
///
/// Google's consent screen opens in the system sign-in sheet
/// (ASWebAuthenticationSession): Google refuses sign-in inside web views,
/// and Safari wouldn't hand the result back. The backend's callback sends
/// a flow the app started to `com.kenneth.k://google-callback?code=…`,
/// which this sheet catches; lib (google.js) then finishes it with a
/// signed-in request to /google/native-callback.
///
/// Rejection codes: CANCELED (the user closed the sheet), UNAVAILABLE,
/// INVALID_ARGUMENT.
@objc(GooglePlugin)
public class GooglePlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "GooglePlugin"
    public let jsName = "KGoogle"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authorize", returnType: CAPPluginReturnPromise),
    ]

    /// Kept alive while the sheet is open.
    private var session: ASWebAuthenticationSession?

    /// { url, callbackScheme } → { url } of the callback the sheet caught.
    @objc func authorize(_ call: CAPPluginCall) {
        guard let raw = call.getString("url"), let url = URL(string: raw), url.scheme == "https",
              let scheme = call.getString("callbackScheme"), !scheme.isEmpty else {
            call.reject("Missing the Google sign-in address", "INVALID_ARGUMENT")
            return
        }

        DispatchQueue.main.async {
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { [weak self] callbackURL, error in
                self?.session = nil
                if let callbackURL {
                    call.resolve(["url": callbackURL.absoluteString])
                } else if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin {
                    call.reject("Connecting Google Calendar was cancelled", "CANCELED")
                } else {
                    call.reject("Google sign-in failed", "UNAVAILABLE")
                }
            }
            session.presentationContextProvider = self
            // Reuse the Google sign-in Safari already has.
            session.prefersEphemeralWebBrowserSession = false
            self.session = session
            if !session.start() {
                self.session = nil
                call.reject("Google sign-in couldn't open", "UNAVAILABLE")
            }
        }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }
}
