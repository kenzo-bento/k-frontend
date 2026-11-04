import Foundation

/// The app's K. session, owned natively.
///
/// The same sessions as the browser's, through /user/native/* (backend
/// web/native_auth.py): a refresh token in the Keychain, rotated on every
/// refresh, and 15-minute access tokens kept in memory. This actor is the
/// only code that ever refreshes, for the web view (through AuthPlugin) and,
/// later, for App Intents, so one refresh-token family is never rotated by
/// two holders at once. The refresh token never leaves this file and the
/// storage.
///
/// Concurrency: callers that need a refresh at the same moment share one
/// request (`refreshTask`). Every login and logout bumps `generation`; a
/// refresh that started before is discarded when it lands, so it can't
/// bring back a session that was signed out or replaced.
actor SessionStore {
    static let shared = SessionStore(
        baseURL: SessionStore.configuredBaseURL(),
        storage: KeychainSessionStorage.preparedForThisInstall()
    )

    /// Refresh when the access token has less than this left.
    static let refreshMargin: TimeInterval = 60

    /// The K. API (Info.plist KAPIBaseURL). Other native callers (KAPI)
    /// use this so there is one place for it.
    nonisolated let baseURL: URL
    private let storage: SessionStorage
    private let http: URLSession

    private var stored: StoredSession?
    private var storageLoaded = false
    private var access: AccessToken?
    private var refreshTask: Task<AccessToken, Error>?
    private var generation = 0

    init(baseURL: URL, storage: SessionStorage, http: URLSession = SessionStore.makeURLSession()) {
        self.baseURL = baseURL
        self.storage = storage
        self.http = http
    }

    // MARK: - Public API

    /// On launch: the saved session, renewed, or nil when there is none
    /// (or it was revoked). Throws `.unavailable` when the server can't be
    /// reached or the Keychain is locked: that says nothing about the session.
    func restore() async throws -> SignedIn? {
        guard try currentSession() != nil else { return nil }
        do {
            let token = try await accessToken()
            guard let session = stored else { return nil }
            return SignedIn(access: token, userId: session.userId, accountChanged: false)
        } catch AuthError.signedOut {
            return nil
        }
    }

    /// Log in with a password. Replaces any session on this device; if it
    /// belonged to another account, `accountChanged` is true.
    func login(username: String, password: String) async throws -> SignedIn {
        let previous = try? currentSession()

        var request = URLRequest(url: baseURL.appendingPathComponent("user/native/token"))
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.httpBody = Self.formBody(["username": username, "password": password])

        let (data, status) = try await send(request)
        switch status {
        case 200: break
        case 400, 401, 422: throw AuthError.invalidCredentials
        case 429: throw AuthError.rateLimited
        default: throw AuthError.unavailable("Login failed: \(status)")
        }
        let body = try Self.decode(TokenResponse.self, data)
        guard let refreshToken = body.refreshToken else { throw AuthError.unavailable("No refresh token") }

        // A new session from here on: anything in flight belongs to the old one.
        generation += 1
        refreshTask?.cancel()
        refreshTask = nil

        let session = StoredSession(refreshToken: refreshToken, userId: body.userId)
        do {
            try storage.save(session)
        } catch {
            // Without the Keychain the session can't survive a restart; don't
            // pretend it can. Revoke what the server just issued.
            await Self.revoke(refreshToken, baseURL: baseURL, http: http)
            throw AuthError.unavailable("Couldn't save the session: \(error)")
        }
        stored = session
        storageLoaded = true
        let token = body.token(now: Date())
        access = token

        if let previous, previous.refreshToken != refreshToken {
            await Self.revoke(previous.refreshToken, baseURL: baseURL, http: http)
        }
        let changed = previous.map { $0.userId != body.userId } ?? false
        return SignedIn(access: token, userId: body.userId, accountChanged: changed)
    }

    /// A valid access token, refreshing first if needed.
    ///
    /// Pass `rejected` with the token an API call just got a 401 for: if it
    /// is still the current one, it is replaced; if another caller already
    /// replaced it, the newer one is returned without another refresh.
    func accessToken(rejected: String? = nil) async throws -> AccessToken {
        if let current = access {
            let stillGood = current.expiresAt.timeIntervalSinceNow > Self.refreshMargin
            if stillGood && (rejected == nil || rejected != current.value) {
                return current
            }
        }

        let started = generation
        do {
            let token = try await sharedRefresh()
            if started != generation { return try await accessToken() }
            return token
        } catch {
            // The session was replaced or signed out while this waited: answer
            // for the current one instead.
            if started != generation { return try await accessToken() }
            throw error
        }
    }

    /// Sign out on this device. Always succeeds locally; the server is told
    /// on a best-effort basis.
    func logout() async {
        let session = try? currentSession()
        endLocalSession()
        if let session {
            await Self.revoke(session.refreshToken, baseURL: baseURL, http: http)
        }
    }

    /// Sign out on every device (the shared /user/auth/logout-all). Like the
    /// web app, a failure leaves this device signed in and throws.
    func logoutAll() async throws {
        let token = try await accessToken()
        var request = URLRequest(url: baseURL.appendingPathComponent("user/auth/logout-all"))
        request.httpMethod = "POST"
        request.setValue("Bearer \(token.value)", forHTTPHeaderField: "Authorization")
        request.setValue("1", forHTTPHeaderField: "X-K-Refresh")

        let (_, status) = try await send(request)
        switch status {
        case 204, 401:
            // 401: already signed out everywhere. Either way, done here.
            endLocalSession()
        case 429:
            throw AuthError.rateLimited
        default:
            throw AuthError.unavailable("Signing out everywhere failed: \(status)")
        }
    }

    // MARK: - Refresh

    private func sharedRefresh() async throws -> AccessToken {
        if let inFlight = refreshTask {
            return try await inFlight.value
        }
        let started = generation
        let task = Task { try await self.performRefresh(generation: started) }
        refreshTask = task
        defer {
            if refreshTask == task { refreshTask = nil }
        }
        return try await task.value
    }

    private func performRefresh(generation started: Int) async throws -> AccessToken {
        guard let session = try currentSession() else { throw AuthError.signedOut }

        var request = URLRequest(url: baseURL.appendingPathComponent("user/native/refresh"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["refresh_token": session.refreshToken])

        let (data, status) = try await send(request)

        guard started == generation else {
            // Signed out or replaced meanwhile. If the server rotated, nobody
            // holds the successor: revoke it rather than leave it valid.
            if status == 200, let body = try? Self.decode(TokenResponse.self, data), let orphan = body.refreshToken {
                await Self.revoke(orphan, baseURL: baseURL, http: http)
            }
            throw AuthError.signedOut
        }

        switch status {
        case 200:
            let body = try Self.decode(TokenResponse.self, data)
            if let rotated = body.refreshToken {
                // Saved before anyone gets the new access token. If the
                // Keychain write fails, keep going in memory: the server's
                // lost-response recovery covers the old token on next launch.
                let next = StoredSession(refreshToken: rotated, userId: session.userId)
                stored = next
                try? storage.save(next)
            }
            // nil: refreshed moments ago (grace period); keep the token we have.
            let token = body.token(now: Date())
            access = token
            return token
        case 401:
            endLocalSession()
            NotificationCenter.default.post(name: .kSessionEnded, object: nil)
            throw AuthError.signedOut
        case 429:
            throw AuthError.rateLimited
        default:
            throw AuthError.unavailable("Refresh failed: \(status)")
        }
    }

    // MARK: - Helpers

    private func currentSession() throws -> StoredSession? {
        if !storageLoaded {
            do {
                stored = try storage.load()
            } catch {
                // Locked before the first unlock, or unreadable: not signed out.
                throw AuthError.unavailable("Keychain unavailable: \(error)")
            }
            storageLoaded = true
        }
        return stored
    }

    private func endLocalSession() {
        generation += 1
        refreshTask?.cancel()
        refreshTask = nil
        access = nil
        stored = nil
        storageLoaded = true
        try? storage.clear()
    }

    private func send(_ request: URLRequest) async throws -> (Data, Int) {
        do {
            let (data, response) = try await http.data(for: request)
            return (data, (response as? HTTPURLResponse)?.statusCode ?? 0)
        } catch {
            throw AuthError.unavailable("Network: \(error.localizedDescription)")
        }
    }

    private static func revoke(_ refreshToken: String, baseURL: URL, http: URLSession) async {
        var request = URLRequest(url: baseURL.appendingPathComponent("user/native/logout"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(["refresh_token": refreshToken])
        _ = try? await http.data(for: request)
    }

    private static func decode<T: Decodable>(_ type: T.Type, _ data: Data) throws -> T {
        do {
            return try JSONDecoder().decode(type, from: data)
        } catch {
            throw AuthError.unavailable("Unexpected response")
        }
    }

    private static func formBody(_ fields: [String: String]) -> Data {
        var allowed = CharacterSet.alphanumerics
        allowed.insert(charactersIn: "-._~")
        return fields
            .map { "\($0.key)=\($0.value.addingPercentEncoding(withAllowedCharacters: allowed) ?? "")" }
            .joined(separator: "&")
            .data(using: .utf8) ?? Data()
    }

    static func makeURLSession() -> URLSession {
        let config = URLSessionConfiguration.ephemeral  // no cookies, no cache
        config.timeoutIntervalForRequest = 30
        config.httpShouldSetCookies = false
        return URLSession(configuration: config)
    }

    static func configuredBaseURL() -> URL {
        guard let value = Bundle.main.object(forInfoDictionaryKey: "KAPIBaseURL") as? String,
              let url = URL(string: value) else {
            preconditionFailure("Set KAPIBaseURL in Info.plist to the K. API's URL")
        }
        return url
    }
}

// MARK: - Types

struct AccessToken: Sendable, Equatable {
    let value: String
    let expiresAt: Date
}

struct SignedIn: Sendable {
    let access: AccessToken
    let userId: Int
    let accountChanged: Bool
}

/// What the Keychain keeps: the refresh token and whose it is.
struct StoredSession: Codable, Sendable, Equatable {
    var refreshToken: String
    var userId: Int
}

enum AuthError: Error, Equatable {
    case invalidCredentials
    /// No session, or the server refused it (expired, revoked, reused).
    case signedOut
    case rateLimited
    /// Network, server or Keychain trouble: says nothing about the session.
    case unavailable(String)
}

protocol SessionStorage: Sendable {
    func load() throws -> StoredSession?
    func save(_ session: StoredSession) throws
    func clear() throws
}

extension Notification.Name {
    /// The server ended the session (refresh got a 401).
    static let kSessionEnded = Notification.Name("KSessionEnded")
}

private struct TokenResponse: Decodable {
    let accessToken: String
    let expiresIn: Int
    let refreshToken: String?
    let userId: Int

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case expiresIn = "expires_in"
        case refreshToken = "refresh_token"
        case userId = "user_id"
    }

    func token(now: Date) -> AccessToken {
        AccessToken(value: accessToken, expiresAt: now.addingTimeInterval(TimeInterval(expiresIn)))
    }
}
