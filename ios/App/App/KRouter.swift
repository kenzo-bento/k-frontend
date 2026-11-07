import Foundation

/// The schedule reads the Shortcuts-app intents use ("What's Cooking",
/// "What's Next"). "Check in with K." no longer routes on the phone: every
/// spoken request goes to K., which decides whether it's a question, a
/// plan or a goodbye (SiriActions.converse).
enum KRoute: Equatable, Sendable {
    /// Read today's schedule.
    case today
    /// Read tomorrow's schedule.
    case tomorrow
    /// What's on now and what's next.
    case next
}
