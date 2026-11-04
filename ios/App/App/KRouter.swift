import Foundation

/// Where "Talk to K." sends what the user says next.
///
/// Deterministic and deliberately narrow: an utterance goes to a schedule
/// route only if the whole utterance (after small talk like "okay" or
/// "please" is trimmed) is one of a short list of schedule questions.
/// Anything else, including "Help me plan tomorrow" or a schedule question
/// with more attached, goes to K.'s prompt pipeline with the user's
/// original words. Guessing wrong toward the pipeline costs a little time;
/// guessing wrong toward a schedule read would drop the user's request.
enum KRoute: Equatable, Sendable {
    /// Route A: read today's schedule.
    case today
    /// Route B: read tomorrow's schedule.
    case tomorrow
    /// Route C: what's on now and what's next.
    case next
    /// Route D: send the original utterance to /prompt.
    case prompt(String)
    /// Not a request: "never mind", "cancel". Nothing is sent anywhere.
    case dismiss
}

enum KRouter {
    static func route(_ utterance: String) -> KRoute {
        let text = normalize(utterance)
        if text.isEmpty || dismissals.contains(text) { return .dismiss }
        if matches(text, nextPatterns) { return .next }
        if matches(text, dayPatterns(day: "today", optionalDay: true)) { return .today }
        if matches(text, dayPatterns(day: "tomorrow", optionalDay: false)) { return .tomorrow }
        return .prompt(utterance.trimmingCharacters(in: .whitespacesAndNewlines))
    }

    // MARK: - Patterns (each must match the whole normalized utterance)

    private static let dismissals: Set<String> = [
        "never mind", "nevermind", "cancel", "nothing", "stop", "no", "nope", "forget it", "that's all", "no thanks",
    ]

    private static let nextPatterns: [String] = [
        #"what's (next|up next|coming up|coming up next)( today)?"#,
        #"what's (my|the) next (task|thing|item|event|one)"#,
        #"what's next on (my|the) (schedule|list|agenda|calendar)"#,
        #"what do i (need|have) to do next"#,
        #"what should i (do|work on) next"#,
        #"what am i (doing|working on) next"#,
        #"(tell me )?what's next"#,
    ]

    /// The schedule questions for one day. With `optionalDay`, the day can
    /// be left out ("What's cooking?" means today).
    private static func dayPatterns(day: String, optionalDay: Bool) -> [String] {
        let d = optionalDay ? "( (for )?\(day))?" : " (for )?\(day)"
        let owned = "(my|the)"
        return [
            #"what's cooking"# + d,
            #"what's (happening|going on|on deck|planned|lined up)"# + " (for )?\(day)",
            #"what's on (my|the) (schedule|calendar|agenda|plate)"# + d,
            #"what's \#(owned) (schedule|agenda|day|plan)( (look|looking))?( like)?"# + d,
            #"what does \#(owned) (schedule|agenda|day) look like"# + d,
            #"what does \#(day) look like"#,
            #"how does \#(day) look"#,
            #"what's \#(day) look(ing)? like"#,
            #"what do i have( (on|going on|planned|scheduled))?"# + " (for )?\(day)",
            #"(show|tell|read|give)( me)? (my |the )?(schedule|agenda|plan)"# + " (for )?\(day)",
            #"(show|tell|read|give)( me)? \#(day)'s (schedule|agenda|plan)"#,
            #"\#(day)'s (schedule|agenda)"#,
        ]
    }

    private static func matches(_ text: String, _ patterns: [String]) -> Bool {
        patterns.contains { text.range(of: "^\($0)$", options: .regularExpression) != nil }
    }

    // MARK: - Normalizing

    private static let leadingFillers = ["hey", "hi", "ok", "okay", "so", "um", "uh", "yo", "k", "kay", "please", "and", "well", "alright"]
    private static let trailingFillers = ["please", "for me", "k", "kay", "then"]

    /// Lowercase, straight apostrophes, no punctuation, "what is" → "what's",
    /// and small talk trimmed from both ends.
    static func normalize(_ utterance: String) -> String {
        var text = utterance.lowercased()
            .replacingOccurrences(of: "’", with: "'")
            .replacingOccurrences(of: "‘", with: "'")
        text = text.replacingOccurrences(of: #"[^a-z0-9' ]"#, with: " ", options: .regularExpression)
        text = text.replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespaces)
        for (spoken, written) in [("what is", "what's"), ("whats", "what's"), ("todays", "today's"), ("tomorrows", "tomorrow's")] {
            text = text.replacingOccurrences(of: #"\b\#(spoken)\b"#, with: written, options: .regularExpression)
        }

        var words = text.split(separator: " ").map(String.init)
        var trimmed = true
        while trimmed {
            trimmed = false
            if let first = words.first, leadingFillers.contains(first), words.count > 1 {
                words.removeFirst(); trimmed = true
            }
            for filler in trailingFillers {
                let parts = filler.split(separator: " ").map(String.init)
                if words.count > parts.count, Array(words.suffix(parts.count)) == parts {
                    words.removeLast(parts.count); trimmed = true
                }
            }
        }
        return words.joined(separator: " ")
    }
}
