import Foundation

/// Authenticated calls to the K. API from native code (Siri), with the
/// session SessionStore owns. The user is whoever the access token says:
/// nothing here sends a user id.
///
/// Like the web app's apiFetch: add the access token, and on a 401 hand
/// it back to SessionStore once for a new one. Only SessionStore decides a
/// session is over (a refresh answered 401); a network or server failure
/// never signs anyone out.
struct KAPI: Sendable {
    let session: SessionStore
    let http: URLSession

    static var shared: KAPI {
        KAPI(session: .shared, http: KAPI.makeURLSession())
    }

    static func makeURLSession() -> URLSession {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.timeoutIntervalForRequest = 20
        return URLSession(configuration: config)
    }

    func url(_ path: String, query: [URLQueryItem] = []) -> URL {
        var components = URLComponents(url: session.baseURL.appendingPathComponent(path), resolvingAgainstBaseURL: false)!
        if !query.isEmpty {
            components.queryItems = query
            // "+" in a query string reads as a space on the server; time
            // offsets like +09:00 need it encoded.
            components.percentEncodedQuery = components.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        }
        return components.url!
    }

    /// Send `request` with the access token and return the body.
    func data(for request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        try await authorized(request) { request in
            let (data, response) = try await http.data(for: request)
            return (data, response as! HTTPURLResponse)
        }
    }

    /// Like `data(for:)`, for a streamed response (Server-Sent Events):
    /// returns once the headers arrive.
    func bytes(for request: URLRequest) async throws -> (URLSession.AsyncBytes, HTTPURLResponse) {
        try await authorized(request) { request in
            let (bytes, response) = try await http.bytes(for: request)
            return (bytes, response as! HTTPURLResponse)
        }
    }

    private func authorized<T>(
        _ request: URLRequest,
        send: (URLRequest) async throws -> (T, HTTPURLResponse)
    ) async throws -> (T, HTTPURLResponse) {
        var token = try await accessToken(rejected: nil)
        for attempt in 1...2 {
            var authed = request
            authed.setValue("Bearer \(token.value)", forHTTPHeaderField: "Authorization")
            let result: (T, HTTPURLResponse)
            do {
                result = try await send(authed)
            } catch is CancellationError {
                throw CancellationError()
            } catch let error as URLError where error.code == .cancelled {
                throw CancellationError()
            } catch {
                throw KAPIError.unreachable
            }
            if result.1.statusCode == 401 && attempt == 1 {
                token = try await accessToken(rejected: token.value)
                continue
            }
            if result.1.statusCode == 401 { throw KAPIError.signedOut }
            return result
        }
        throw KAPIError.signedOut
    }

    private func accessToken(rejected: String?) async throws -> AccessToken {
        do {
            return try await session.accessToken(rejected: rejected)
        } catch AuthError.signedOut {
            throw KAPIError.signedOut
        } catch AuthError.rateLimited {
            throw KAPIError.server(429)
        } catch {
            // Network trouble, a server error during refresh, or a locked
            // Keychain: the session itself may be fine.
            throw KAPIError.unreachable
        }
    }
}

enum KAPIError: Error, Equatable {
    /// No session, or the server ended it: the user signs in again in K.
    case signedOut
    /// The request never got an answer (offline, timeout, Keychain locked).
    case unreachable
    /// The server answered with an error status.
    case server(Int)
    /// No answer within the time Siri can wait. The request may still have
    /// reached K.
    case timedOut
    /// The server answered with something unreadable.
    case unexpected
}
