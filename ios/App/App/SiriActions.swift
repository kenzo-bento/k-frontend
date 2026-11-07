import Foundation

/// What the Siri intents do, without the App Intents framework, so it can
/// be tested on its own. KIntents.swift wraps these for Siri.
struct SiriActions: Sendable {
    let api: KAPI

    static var shared: SiriActions { SiriActions(api: .shared) }

    // MARK: - Tell K.

    enum TellKOutcome: Equatable, Sendable {
        /// K. started planning; the result lands in the calendar shortly.
        case accepted
        /// K. finished within the wait: what it added or changed.
        case done(names: [String])
        /// K. answered with a reason it couldn't plan this.
        case refused(String)
    }

    /// Send `text` to /prompt and return as soon as K. has started on it.
    ///
    /// Planning takes from seconds to over a minute; Siri can't wait that
    /// long. /prompt streams progress and runs the plan to completion on
    /// the server even if the caller hangs up, so the first status event
    /// is the acknowledgment: from then on the plan will be saved.
    func tellK(_ text: String, acknowledgmentTimeout: TimeInterval = 8) async throws -> TellKOutcome {
        var request = URLRequest(url: api.url("prompt"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        request.httpBody = try JSONEncoder().encode(["input": text])

        return try await withThrowingTaskGroup(of: TellKOutcome?.self) { group in
            group.addTask { try await self.firstAnswer(to: request) }
            group.addTask {
                try await Task.sleep(nanoseconds: UInt64(acknowledgmentTimeout * 1_000_000_000))
                return nil
            }
            defer { group.cancelAll() }  // hangs up the stream; the plan carries on
            guard let first = try await group.next(), let outcome = first else {
                throw KAPIError.timedOut
            }
            return outcome
        }
    }

    private func firstAnswer(to request: URLRequest) async throws -> TellKOutcome {
        let (bytes, response) = try await api.bytes(for: request)
        guard (200..<300).contains(response.statusCode) else {
            throw KAPIError.server(response.statusCode)
        }

        var event = "message"
        for try await line in bytes.lines {
            if line.hasPrefix("event:") {
                event = line.dropFirst("event:".count).trimmingCharacters(in: .whitespaces)
                continue
            }
            guard line.hasPrefix("data:") else { continue }
            let payload = Data(line.dropFirst("data:".count).utf8)
            let json = (try? JSONSerialization.jsonObject(with: payload)) as? [String: Any] ?? [:]
            switch event {
            case "status":
                return .accepted
            case "complete":
                let tasks = (json["tasks"] as? [[String: Any]]) ?? []
                let series = (json["series"] as? [[String: Any]]) ?? []
                return .done(names: (tasks + series).compactMap { $0["name"] as? String })
            case "error":
                return .refused((json["message"] as? String) ?? "K. couldn't plan that.")
            default:
                continue
            }
        }
        throw KAPIError.unexpected
    }

    // MARK: - Talk to K.

    /// What Siri says back for a routed request.
    ///
    /// Schedule routes only read: GET /user/me for the user's K. timezone,
    /// then GET /calendar for that day. "Today" and "tomorrow" are the
    /// user's days in that timezone, wherever the phone is. The prompt route
    /// is the same /prompt call as before, with the user's own words.
    func reply(to route: KRoute, now: Date = Date()) async throws -> String {
        switch route {
        case .today, .tomorrow:
            let calendar = try await userCalendar()
            let day = route == .today ? now : calendar.date(byAdding: .day, value: 1, to: now)!
            let items = try await items(on: day, calendar: calendar)
            return Self.summary(of: items, on: day, now: now, calendar: calendar)
        case .next:
            let calendar = try await userCalendar()
            let items = try await items(on: now, calendar: calendar)
            return Self.whatsNext(in: items, now: now, calendar: calendar)
        }
    }

    /// The schedule for the calendar date `date` shows on this phone (from
    /// the Shortcuts app's date picker), read in the user's K. timezone.
    func reply(forDateOf date: Date, now: Date = Date()) async throws -> String {
        let calendar = try await userCalendar()
        let parts = Calendar.current.dateComponents([.year, .month, .day], from: date)
        let day = calendar.date(from: parts) ?? date
        let items = try await items(on: day, calendar: calendar)
        return Self.summary(of: items, on: day, now: now, calendar: calendar)
    }

    /// The calendar in the user's K. timezone (GET /user/me).
    func userCalendar() async throws -> Calendar {
        let (data, response) = try await api.data(for: URLRequest(url: api.url("user/me")))
        guard response.statusCode == 200 else { throw KAPIError.server(response.statusCode) }
        let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        var calendar = Calendar.current
        if let name = json?["timezone"] as? String, let zone = TimeZone(identifier: name) {
            calendar.timeZone = zone
        }
        return calendar
    }

    /// What Siri says after sending a request to K. The server's own error
    /// text is never read out.
    static func spoken(_ outcome: TellKOutcome) -> String {
        switch outcome {
        case .accepted:
            return "Got it. K. is planning that now, and it'll be on your calendar shortly."
        case .done(let names) where names.isEmpty:
            return "Done. K. didn't need to change anything."
        case .done(let names):
            return "Done. K. planned \(ListFormatter.localizedString(byJoining: Array(names.prefix(3))))."
        case .refused:
            return "K. couldn't plan that one. Try saying it another way."
        }
    }

    // MARK: - Check in with K. (natural language)

    /// What K. said back to one spoken turn.
    enum VoiceReply: Equatable, Sendable {
        /// K. answered a question about the schedule.
        case answer(String)
        /// K. understood a request and is planning it: what it understood.
        case planning(String)
        /// K. finished planning within the wait: what it added or changed.
        case done(names: [String])
        /// K. needs an answer first ("What time is your test on Monday?").
        case question(String, original: String)
        /// The user is done talking ("that's all").
        case goodbye(String)
        /// K. couldn't do it.
        case refused
    }

    /// The user's answer to K.'s question, sent with the next turn.
    struct FollowUp: Equatable, Sendable {
        let original: String
        let question: String
        let answer: String
    }

    /// Send one spoken turn to K. and return its first real reply.
    ///
    /// Everything goes to /prompt with ``channel: voice``: K. decides
    /// whether it is a question, a plan or a goodbye. A plan keeps running
    /// on the server after this returns (on ``understood``), so Siri can
    /// answer within a few seconds.
    func converse(_ text: String, followUp: FollowUp? = nil, timeout: TimeInterval = 12) async throws -> VoiceReply {
        var body: [String: Any] = ["input": text, "allow_clarification": true, "channel": "voice"]
        if let followUp {
            body["follow_up"] = ["original_prompt": followUp.original, "question": followUp.question,
                                 "answer": followUp.answer]
        }
        var request = URLRequest(url: api.url("prompt"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)

        return try await withThrowingTaskGroup(of: VoiceReply?.self) { group in
            group.addTask { try await self.firstVoiceReply(to: request) }
            group.addTask {
                try await Task.sleep(nanoseconds: UInt64(timeout * 1_000_000_000))
                return nil
            }
            defer { group.cancelAll() }  // hangs up the stream; a plan carries on
            guard let first = try await group.next(), let reply = first else {
                throw KAPIError.timedOut
            }
            return reply
        }
    }

    private func firstVoiceReply(to request: URLRequest) async throws -> VoiceReply {
        let (bytes, response) = try await api.bytes(for: request)
        guard (200..<300).contains(response.statusCode) else {
            throw KAPIError.server(response.statusCode)
        }

        var event = "message"
        for try await line in bytes.lines {
            if line.hasPrefix("event:") {
                event = line.dropFirst("event:".count).trimmingCharacters(in: .whitespaces)
                continue
            }
            guard line.hasPrefix("data:") else { continue }
            let payload = Data(line.dropFirst("data:".count).utf8)
            let json = (try? JSONSerialization.jsonObject(with: payload)) as? [String: Any] ?? [:]
            switch event {
            case "answer":
                let speech = (json["speech"] as? String) ?? ""
                return json["kind"] as? String == "dismiss" ? .goodbye(speech) : .answer(speech)
            case "understood":
                return .planning((json["summary"] as? String) ?? "")
            case "clarify":
                let question = (json["question"] as? String) ?? "Can you tell me a bit more?"
                return .question(question, original: (json["original_prompt"] as? String) ?? "")
            case "complete":
                let tasks = (json["tasks"] as? [[String: Any]]) ?? []
                let series = (json["series"] as? [[String: Any]]) ?? []
                let allDay = (json["all_day"] as? [[String: Any]]) ?? []
                return .done(names: (tasks + series + allDay).compactMap { $0["name"] as? String })
            case "error":
                return .refused
            default:
                continue  // progress
            }
        }
        throw KAPIError.unexpected
    }

    /// What Siri says for a reply that isn't a question or a goodbye.
    static func spoken(_ reply: VoiceReply) -> String {
        switch reply {
        case .answer(let speech):
            return speech.isEmpty ? "I couldn't check your schedule just now." : speech
        case .planning(let summary) where summary.isEmpty:
            return spoken(TellKOutcome.accepted)
        case .planning(let summary):
            return "\(summary) It'll be on your calendar shortly."
        case .done(let names):
            return spoken(TellKOutcome.done(names: names))
        case .refused:
            return spoken(TellKOutcome.refused(""))
        case .question(let question, _):
            return question
        case .goodbye(let speech):
            return speech.isEmpty ? "Okay." : speech
        }
    }

    // MARK: - Schedule

    struct Item: Decodable, Equatable, Sendable {
        let name: String
        let startTime: Date
        let endTime: Date
        let completed: Bool

        enum CodingKeys: String, CodingKey {
            case name, completed
            case startTime = "start_time"
            case endTime = "end_time"
        }
    }

    /// The tasks and occurrences on `day`, earliest first.
    ///
    /// "Today" is the phone's day: the range is midnight to midnight in the
    /// phone's timezone, sent with its offset, so it doesn't depend on the
    /// timezone in the K. profile. Times are read out in the same zone.
    func items(on day: Date, calendar: Calendar = .current) async throws -> [Item] {
        let start = calendar.startOfDay(for: day)
        let end = calendar.date(byAdding: .day, value: 1, to: start)!
        let query = [
            URLQueryItem(name: "start", value: Self.localTimestamp(start, calendar: calendar)),
            URLQueryItem(name: "end", value: Self.localTimestamp(end, calendar: calendar)),
        ]
        let (data, response) = try await api.data(for: URLRequest(url: api.url("calendar", query: query)))
        guard response.statusCode == 200 else { throw KAPIError.server(response.statusCode) }

        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let text = try decoder.singleValueContainer().decode(String.self)
            guard let date = Self.parseTimestamp(text) else {
                throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: text))
            }
            return date
        }
        do {
            return try decoder.decode([Item].self, from: data).sorted { $0.startTime < $1.startTime }
        } catch {
            throw KAPIError.unexpected
        }
    }

    /// What Siri says about `items` on `day`.
    static func summary(of items: [Item], on day: Date, now: Date = Date(), calendar: Calendar = .current,
                        locale: Locale = .current) -> String {
        let when = dayPhrase(day, now: now, calendar: calendar, locale: locale)
        guard !items.isEmpty else { return "You have nothing scheduled \(when)." }

        let isToday = calendar.isDate(day, inSameDayAs: now)
        // Today, what's over or checked off isn't news.
        let left = items.filter { !$0.completed && (!isToday || $0.endTime > now) }
        guard !left.isEmpty else {
            return isToday ? "You're all done for today." : "Everything \(when) is already checked off."
        }

        let time = DateFormatter()
        time.locale = locale
        time.calendar = calendar
        time.timeZone = calendar.timeZone
        time.dateStyle = .none
        time.timeStyle = .short

        let shown = left.prefix(3).map { "\($0.name) at \(time.string(from: $0.startTime))" }
        let list = ListFormatter.localizedString(byJoining: Array(shown))
        let count = left.count == 1 ? "1 thing" : "\(left.count) things"
        let leftWord = isToday && left.count < items.count ? " left" : ""
        var sentence = "You have \(count)\(leftWord) \(when): \(list)."
        if left.count > 3 {
            sentence += " Plus \(left.count - 3) more."
        }
        return sentence
    }

    /// What Siri says to "what's next?": what's underway now, if anything,
    /// and the next thing today that isn't done.
    static func whatsNext(in items: [Item], now: Date = Date(), calendar: Calendar = .current,
                          locale: Locale = .current) -> String {
        let open = items.filter { !$0.completed }
        let current = open.first { $0.startTime <= now && now < $0.endTime }
        let next = open.first { $0.startTime > now }

        let time = DateFormatter()
        time.locale = locale
        time.calendar = calendar
        time.timeZone = calendar.timeZone
        time.dateStyle = .none
        time.timeStyle = .short

        switch (current, next) {
        case let (current?, next?):
            return "You're on \(current.name) until \(time.string(from: current.endTime)). Next is \(next.name) at \(time.string(from: next.startTime))."
        case let (current?, nil):
            return "You're on \(current.name) until \(time.string(from: current.endTime)). That's the last thing today."
        case let (nil, next?):
            return "Next up: \(next.name) at \(time.string(from: next.startTime))."
        case (nil, nil):
            return "Nothing else is on your schedule today."
        }
    }

    static func dayPhrase(_ day: Date, now: Date, calendar: Calendar, locale: Locale) -> String {
        if calendar.isDate(day, inSameDayAs: now) { return "today" }
        if let tomorrow = calendar.date(byAdding: .day, value: 1, to: now), calendar.isDate(day, inSameDayAs: tomorrow) {
            return "tomorrow"
        }
        if let yesterday = calendar.date(byAdding: .day, value: -1, to: now), calendar.isDate(day, inSameDayAs: yesterday) {
            return "yesterday"
        }
        let format = DateFormatter()
        format.locale = locale
        format.calendar = calendar
        format.timeZone = calendar.timeZone
        format.setLocalizedDateFormatFromTemplate("EEEEMMMMd")
        return "on \(format.string(from: day))"
    }

    // MARK: - Timestamps

    /// "2026-11-04T00:00:00-05:00": local wall-clock time with its offset.
    static func localTimestamp(_ date: Date, calendar: Calendar) -> String {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.calendar = Calendar(identifier: .gregorian)
        format.timeZone = calendar.timeZone
        format.dateFormat = "yyyy-MM-dd'T'HH:mm:ssxxxxx"
        return format.string(from: date)
    }

    /// The API's timestamps: ISO 8601 with an offset, with or without
    /// fractional seconds.
    static func parseTimestamp(_ text: String) -> Date? {
        let plain = ISO8601DateFormatter()
        plain.formatOptions = [.withInternetDateTime]
        if let date = plain.date(from: text) { return date }
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return fractional.date(from: text)
    }
}
