import Foundation
import Security

/// The K. session in the iOS Keychain: one generic-password item holding
/// the refresh token and the user it belongs to.
///
/// Accessibility is AfterFirstUnlockThisDeviceOnly:
/// - readable in the background once the phone has been unlocked once since
///   it started, so Siri can use it while the phone is locked;
/// - never synced to iCloud Keychain or restored from a backup onto another
///   device ("ThisDeviceOnly").
/// Before that first unlock, reads fail with `KeychainError.locked`, which
/// SessionStore treats as "unavailable", not as "signed out".
final class KeychainSessionStorage: SessionStorage, @unchecked Sendable {
    private static let service = "com.kenneth.k.session"
    private static let account = "session"
    private static let installedKey = "k.session.installed"

    private var baseQuery: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Self.service,
            kSecAttrAccount as String: Self.account,
        ]
    }

    /// Keychain items outlive the app: deleting and reinstalling K. would
    /// otherwise find the old session. On the first launch of an install,
    /// remove it. (UserDefaults is deleted with the app; the Keychain isn't.)
    static func preparedForThisInstall() -> KeychainSessionStorage {
        let storage = KeychainSessionStorage()
        let defaults = UserDefaults.standard
        if !defaults.bool(forKey: installedKey) {
            // Only mark the install once the wipe really happened: before the
            // first unlock the delete fails, and UserDefaults may read empty.
            if (try? storage.clear()) != nil {
                defaults.set(true, forKey: installedKey)
            }
        }
        return storage
    }

    func load() throws -> StoredSession? {
        var query = baseQuery
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne

        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        switch status {
        case errSecSuccess:
            guard let data = item as? Data,
                  let session = try? JSONDecoder().decode(StoredSession.self, from: data) else {
                // Unreadable: drop it rather than fail every launch.
                try clear()
                return nil
            }
            return session
        case errSecItemNotFound:
            return nil
        case errSecInteractionNotAllowed:
            throw KeychainError.locked
        default:
            throw KeychainError.status(status)
        }
    }

    func save(_ session: StoredSession) throws {
        let data = try JSONEncoder().encode(session)
        let attributes: [String: Any] = [
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
        ]

        let status = SecItemUpdate(baseQuery as CFDictionary, attributes as CFDictionary)
        if status == errSecItemNotFound {
            var query = baseQuery
            query.merge(attributes) { _, new in new }
            let added = SecItemAdd(query as CFDictionary, nil)
            guard added == errSecSuccess else { throw KeychainError.status(added) }
        } else if status == errSecInteractionNotAllowed {
            throw KeychainError.locked
        } else if status != errSecSuccess {
            throw KeychainError.status(status)
        }
    }

    func clear() throws {
        let status = SecItemDelete(baseQuery as CFDictionary)
        switch status {
        case errSecSuccess, errSecItemNotFound:
            return
        case errSecInteractionNotAllowed:
            throw KeychainError.locked
        default:
            throw KeychainError.status(status)
        }
    }
}

enum KeychainError: Error {
    /// Protected data isn't available yet (no unlock since the phone started).
    case locked
    case status(OSStatus)
}
