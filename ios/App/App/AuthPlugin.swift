import Capacitor
import Foundation

/// The bridge between lib/api.js and SessionStore.
///
/// JavaScript gets access tokens (15 minutes, as in the browser) and
/// nothing else: the refresh token stays in SessionStore and the Keychain.
///
/// Rejection codes: INVALID_CREDENTIALS, SIGNED_OUT, RATE_LIMITED,
/// UNAVAILABLE (network, server or Keychain; the session may be fine),
/// INVALID_ARGUMENT. Event: "sessionEnded" when the server ends the session.
@objc(AuthPlugin)
public class AuthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AuthPlugin"
    public let jsName = "KAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "login", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getAccessToken", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "logout", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "logoutAll", returnType: CAPPluginReturnPromise),
    ]

    private var sessionEndedObserver: NSObjectProtocol?

    override public func load() {
        sessionEndedObserver = NotificationCenter.default.addObserver(
            forName: .kSessionEnded, object: nil, queue: .main
        ) { [weak self] _ in
            self?.notifyListeners("sessionEnded", data: [:])
        }
    }

    deinit {
        if let sessionEndedObserver {
            NotificationCenter.default.removeObserver(sessionEndedObserver)
        }
    }

    /// Resolves { signedIn: false } or { signedIn: true, accessToken, expiresAt, userId }.
    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                if let session = try await SessionStore.shared.restore() {
                    call.resolve(["signedIn": true].merging(Self.payload(session)) { _, new in new })
                } else {
                    call.resolve(["signedIn": false])
                }
            } catch {
                Self.reject(call, error)
            }
        }
    }

    /// { username, password } → { accessToken, expiresAt, userId, accountChanged }.
    @objc func login(_ call: CAPPluginCall) {
        guard let username = call.getString("username"), !username.isEmpty,
              let password = call.getString("password"), !password.isEmpty else {
            call.reject("Enter your username and password", "INVALID_ARGUMENT")
            return
        }
        Task {
            do {
                let session = try await SessionStore.shared.login(username: username, password: password)
                call.resolve(Self.payload(session))
            } catch {
                Self.reject(call, error)
            }
        }
    }

    /// { rejected? } → { accessToken, expiresAt }. Pass `rejected` with a
    /// token the API just answered 401 to, to get a fresh one.
    @objc func getAccessToken(_ call: CAPPluginCall) {
        let rejected = call.getString("rejected")
        Task {
            do {
                let token = try await SessionStore.shared.accessToken(rejected: rejected)
                call.resolve(Self.tokenPayload(token))
            } catch {
                Self.reject(call, error)
            }
        }
    }

    @objc func logout(_ call: CAPPluginCall) {
        Task {
            await SessionStore.shared.logout()
            call.resolve()
        }
    }

    @objc func logoutAll(_ call: CAPPluginCall) {
        Task {
            do {
                try await SessionStore.shared.logoutAll()
                call.resolve()
            } catch {
                Self.reject(call, error)
            }
        }
    }

    // MARK: - Payloads

    private static func tokenPayload(_ token: AccessToken) -> [String: Any] {
        [
            "accessToken": token.value,
            // Milliseconds, like Date.now() in JavaScript.
            "expiresAt": (token.expiresAt.timeIntervalSince1970 * 1000).rounded(),
        ]
    }

    private static func payload(_ session: SignedIn) -> [String: Any] {
        tokenPayload(session.access).merging([
            "userId": session.userId,
            "accountChanged": session.accountChanged,
        ]) { _, new in new }
    }

    private static func reject(_ call: CAPPluginCall, _ error: Error) {
        switch error as? AuthError {
        case .invalidCredentials:
            call.reject("Invalid username or password", "INVALID_CREDENTIALS")
        case .signedOut:
            call.reject("Signed out", "SIGNED_OUT")
        case .rateLimited:
            call.reject("Too many attempts; try again in a minute", "RATE_LIMITED")
        case .unavailable(let detail):
            call.reject("K. can't be reached right now", "UNAVAILABLE", nil, ["detail": detail])
        case nil:
            call.reject("K. can't be reached right now", "UNAVAILABLE")
        }
    }
}
