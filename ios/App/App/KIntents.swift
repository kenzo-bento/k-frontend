import AppIntents
import Foundation

// Siri for K. (iOS 16+; on iOS 15 the app runs without these).
//
// One Siri entry point, "Check in with K.": Siri asks "What's up? What can I
// help you with?", and KRouter sends the answer to today's or tomorrow's
// schedule, what's next, or K.'s prompt pipeline. The other intents below
// have no Siri phrase; they stay available in the Shortcuts app (and so
// for the Action Button) and use the same code.
//
// Intents run without opening the app: iOS launches K. in the background,
// without the web view, and SessionStore signs the request in from the
// Keychain. They run while the phone is locked ("Allow Siri When Locked"),
// reads and changes alike, by the owner's choice: anyone holding the locked
// phone can use them. The Keychain item is AfterFirstUnlock, so after a
// restart they work only once the phone has been unlocked once.

// MARK: - Check in with K.

/// The type keeps its first name so shortcuts built on it keep working.
@available(iOS 16.0, *)
struct TalkToKIntent: AppIntent {
    static var title: LocalizedStringResource = "Check In with K."
    static var description = IntentDescription("Ask K. what's cooking today or tomorrow, or what's next, or tell it something to plan.")
    static var openAppWhenRun: Bool = false
    static var authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

    /// Not part of any phrase, so Siri asks for it with this dialog and
    /// takes the user's next answer as the value: Apple's way to get a
    /// second utterance. If the answer is unusable, Siri asks again.
    @Parameter(title: "Request", requestValueDialog: IntentDialog("What's up? What can I help you with?"))
    var request: String

    static var parameterSummary: some ParameterSummary {
        Summary("Check in with K.: \(\.$request)")
    }

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let text = request.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else {
            throw $request.needsValueError("What can I help you with?")
        }

        let route = KRouter.route(text)
        let reply: String
        do {
            reply = try await SiriActions.shared.reply(to: route)
        } catch {
            if case .prompt = route {
                throw SiriFailure(error, timedOut: "K. is taking a while to answer. It may be starting up, so check your calendar in a minute before asking again.")
            }
            throw SiriFailure(error, timedOut: "K. is taking too long to answer. Try again in a minute.")
        }
        return .result(dialog: "\(reply)")
    }
}

// MARK: - Shortcuts-app intents (no Siri phrase; "Check in with K." covers them)

/// Asks what to plan, then sends it to K. The type keeps its original name
/// so shortcuts people already built on it keep working.
@available(iOS 16.0, *)
struct TellKIntent: AppIntent {
    static var title: LocalizedStringResource = "Ask K. to Plan"
    static var description = IntentDescription("Tell K. what you need to do, like “I have an exam on Friday,” and K. plans it.")
    static var openAppWhenRun: Bool = false
    static var authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

    @Parameter(title: "Request", requestValueDialog: IntentDialog("What should K. plan?"))
    var request: String

    static var parameterSummary: some ParameterSummary {
        Summary("Ask K. to plan \(\.$request)")
    }

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let text = request.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else {
            throw $request.needsValueError("What should K. plan?")
        }
        return .result(dialog: try await planDialog(for: text))
    }
}

/// Sends "Plan my day today." to K.
@available(iOS 16.0, *)
struct PlanMyDayIntent: AppIntent {
    static var title: LocalizedStringResource = "Plan My Day with K."
    static var description = IntentDescription("Ask K. to plan your day.")
    static var openAppWhenRun: Bool = false
    static var authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

    func perform() async throws -> some IntentResult & ProvidesDialog {
        .result(dialog: try await planDialog(for: "Plan my day today."))
    }
}

/// Send `text` to K. and say how it went (shared by the planning intents).
@available(iOS 16.0, *)
private func planDialog(for text: String) async throws -> IntentDialog {
    let outcome: SiriActions.TellKOutcome
    do {
        outcome = try await SiriActions.shared.tellK(text)
    } catch {
        throw SiriFailure(error, timedOut: "K. is taking a while to answer. It may be starting up, so check your calendar in a minute before asking again.")
    }

    return "\(SiriActions.spoken(outcome))"
}

// MARK: - What's next

/// What's on now and what's next, in the user's K. timezone.
@available(iOS 16.0, *)
struct WhatsNextIntent: AppIntent {
    static var title: LocalizedStringResource = "What's Next"
    static var description = IntentDescription("Hear what you're on now in K. and what's next today.")
    static var openAppWhenRun: Bool = false
    static var authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

    func perform() async throws -> some IntentResult & ProvidesDialog {
        do {
            return .result(dialog: "\(try await SiriActions.shared.reply(to: .next))")
        } catch {
            throw SiriFailure(error, timedOut: "K. is taking too long to answer. Try again in a minute.")
        }
    }
}

// MARK: - Schedule

@available(iOS 16.0, *)
enum ScheduleDay: String, AppEnum {
    case today
    case tomorrow

    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Day"
    static var caseDisplayRepresentations: [ScheduleDay: DisplayRepresentation] = [
        .today: "today",
        .tomorrow: "tomorrow",
    ]
}

@available(iOS 16.0, *)
struct GetKScheduleIntent: AppIntent {
    static var title: LocalizedStringResource = "What's Cooking"
    static var description = IntentDescription("Hear what's on your K. schedule today or tomorrow.")
    static var openAppWhenRun: Bool = false
    static var authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

    @Parameter(title: "Day", default: .today)
    var day: ScheduleDay

    /// Any other date, from the Shortcuts app. Siri phrases can't carry a
    /// free date, only Day.
    @Parameter(title: "Date", description: "A specific date. When set, it's used instead of Day.")
    var date: Date?

    static var parameterSummary: some ParameterSummary {
        Summary("Get my K. schedule for \(\.$day)") {
            \.$date
        }
    }

    func perform() async throws -> some IntentResult & ProvidesDialog {
        do {
            let reply: String
            if let date {
                reply = try await SiriActions.shared.reply(forDateOf: date)
            } else {
                reply = try await SiriActions.shared.reply(to: day == .tomorrow ? .tomorrow : .today)
            }
            return .result(dialog: "\(reply)")
        } catch {
            throw SiriFailure(error, timedOut: "K. is taking too long to answer. Try again in a minute.")
        }
    }
}

// MARK: - Phrases

/// One Siri entry point. Every App Shortcut phrase must contain the app
/// name (\(.applicationName): "K.", plus "K", "Kay" and "K Planner" from
/// Info.plist's INAlternativeAppNames), and free text can't be part of a
/// phrase, so the request itself comes from TalkToKIntent's follow-up
/// question. No "talk to", "tell", "call" or "message": Siri reads those
/// as calling or texting a contact.
@available(iOS 16.0, *)
struct KShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: TalkToKIntent(),
            phrases: [
                "Check in with \(.applicationName)",
            ]
        )
    }
}

// MARK: - Errors Siri speaks

/// Says what went wrong and what to do: signed out (open K.), offline,
/// or a problem on K.'s side. None of these touch the saved session;
/// only SessionStore ends it, and only when the server refuses it.
@available(iOS 16.0, *)
struct SiriFailure: Error, CustomLocalizedStringResourceConvertible {
    let localizedStringResource: LocalizedStringResource

    init(_ error: Error, timedOut: LocalizedStringResource) {
        switch error as? KAPIError {
        case .signedOut:
            localizedStringResource = "You're signed out of K. Open K. and sign in again."
        case .unreachable:
            localizedStringResource = "I can't reach K. right now. Check your connection and try again."
        case .timedOut:
            localizedStringResource = timedOut
        case .server(429):
            localizedStringResource = "K. is busy right now. Try again in a minute."
        case .server(let status) where status >= 500:
            localizedStringResource = "K. ran into a problem on its end. Try again in a bit."
        case .server:
            localizedStringResource = "K. couldn't do that."
        case .unexpected, nil:
            localizedStringResource = "Something went wrong talking to K. Try again in a bit."
        }
    }
}
