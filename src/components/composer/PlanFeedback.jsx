import { useEffect, useRef, useState } from "react";
import { AlertIcon, CloseIcon, RepeatIcon } from "../icons";
import { Spinner } from "../ui/controls";
import { isAllDay, itemKey, isOccurrence } from "../../lib/items";
import { dayHeading, formatDateKeyRange, formatTimeRange, fromDateKey } from "../../lib/time";

// The stages the backend reports, in order.
const STAGES = [
  { id: "characterizing", label: "Understanding" },
  { id: "scheduling", label: "Finding time" },
  { id: "reviewing", label: "Checking the plan" },
  { id: "completed", label: "Saving" },
];

/** K. at work: the request, and which of the four steps it's on. */
export function PlanningStatus({ run }) {
  const current = Math.max(0, STAGES.findIndex((stage) => stage.id === run.stage));

  return (
    <div className="plan plan-running" role="status" aria-live="polite">
      <p className="plan-prompt display">{run.prompt}</p>
      {run.summary && <p className="plan-understood">{run.summary}</p>}
      <ol className="plan-steps" aria-label="Planning progress">
        {STAGES.map((stage, index) => (
          <li
            key={stage.id}
            className={index < current ? "is-done" : index === current ? "is-current" : undefined}
            aria-current={index === current ? "step" : undefined}
          >
            <span className="plan-step-bar" aria-hidden="true" />
            <span className="plan-step-label">{stage.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// What the answer field suggests, by what K. asked.
const ANSWER_PLACEHOLDER = {
  missing_time: "A time, like 2pm, or “all day”",
  which_item: "Or say which one",
};

/**
 * K. asks before planning: the question, the request it is about, an answer
 * per option (the first focused) and, when K. takes any answer, a field to
 * type one. The composer also sends what's typed in it as the answer.
 */
export function PlanQuestion({ clarification, onAnswer, onDismiss }) {
  const firstRef = useRef(null);
  const [text, setText] = useState("");
  // Guards a double send; the question is replaced by K.'s progress once
  // the answer goes out, so this only shows for a moment.
  const [sending, setSending] = useState(false);
  const options = clarification.options ?? [];
  const fieldId = "plan-question-answer";
  const questionId = "plan-question-text";
  const canSend = Boolean(text.trim()) && !sending;

  useEffect(() => {
    firstRef.current?.focus();
  }, [clarification]);

  async function send(answer) {
    if (sending) return;
    setSending(true);
    const accepted = await onAnswer(answer);
    // false: another request was already running, so nothing went out.
    if (accepted === false) setSending(false);
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (canSend) send(text);
  }

  return (
    <section className="plan plan-question" aria-labelledby={questionId} aria-live="polite">
      <div className="plan-body">
        <p id={questionId} className="plan-question-text display">
          {clarification.question}
        </p>
        <p className="plan-quote">{clarification.original_prompt || clarification.prompt}</p>

        {options.length > 0 && (
          <div className="plan-replies" role="group" aria-label="Suggested answers">
            {options.map((option, index) => (
              <button
                key={`${option.label}-${index}`}
                ref={index === 0 ? firstRef : undefined}
                type="button"
                className="plan-reply"
                disabled={sending}
                onClick={() => send(option.answer || option.label)}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        {clarification.allow_free_text && (
          <form className={`plan-answer${sending ? " is-sending" : ""}`} onSubmit={handleSubmit}>
            <label htmlFor={fieldId} className="visually-hidden">
              Your answer
            </label>
            <input
              id={fieldId}
              ref={options.length === 0 ? firstRef : undefined}
              className="plan-answer-input"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={ANSWER_PLACEHOLDER[clarification.kind] ?? "Or type your answer"}
              enterKeyHint="send"
              autoComplete="off"
              readOnly={sending}
            />
            <button type="submit" className="plan-answer-send" disabled={!canSend} aria-busy={sending || undefined}>
              {sending ? <Spinner small /> : "Answer"}
            </button>
          </form>
        )}
      </div>
      <button
        type="button"
        className="icon-btn icon-btn-sm plan-question-close"
        onClick={onDismiss}
        aria-label="Never mind"
        data-tip="Never mind"
      >
        <CloseIcon />
      </button>
    </section>
  );
}

function summary(items, series, allDay) {
  if (items.length === 0 && series.length === 0 && allDay.length === 0) return "Nothing needed to change for that.";
  const parts = [];
  if (items.length > 0) parts.push(`${items.length} ${items.length === 1 ? "task" : "tasks"}`);
  if (allDay.length > 0) parts.push(`${allDay.length} all-day ${allDay.length === 1 ? "item" : "items"}`);
  if (series.length > 0) parts.push(`${series.length} weekly ${series.length === 1 ? "series" : "series"}`);
  const joined = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return `K. planned ${joined}.`;
}

// Where an item sits in time, for sorting the list: all-day items at the
// start of their first day.
function sortTime(item) {
  return isAllDay(item) ? fromDateKey(item.start_date).getTime() : new Date(item.start_time).getTime();
}

function when(item) {
  if (isAllDay(item)) {
    const label =
      item.start_date === item.end_date
        ? `${dayHeading(fromDateKey(item.start_date))}`
        : formatDateKeyRange(item.start_date, item.end_date);
    return `${label} · All day`;
  }
  const start = new Date(item.start_time);
  const end = new Date(item.end_time);
  return `${dayHeading(start)} ${formatTimeRange(start, end)}`;
}

const VERBS = { created: "Added", updated: "Updated", moved: "Moved", changed: "Changed" };

/**
 * One line for what K. did: the change itself when it touched one thing
 * ("Added “Meeting” to Thu, Nov 12 · All day", "Moved “Gym” to Today
 * 6:00 – 7:00 PM"), a count otherwise.
 */
function closingLine(result) {
  const allDay = result.allDay ?? [];
  const items = result.items ?? [];
  const series = result.series ?? [];
  const things = [...allDay, ...items];

  if (things.length === 1 && series.length === 0) {
    const [item] = things;
    const verb = VERBS[item.change] ?? "Planned";
    const joiner = verb === "Updated" ? "on" : "to";
    return `${verb} “${item.name}” ${joiner} ${when(item)}`;
  }
  if (series.length === 1 && things.length === 0) {
    const [rule] = series;
    const verb = rule.change === "changed" ? "Changed" : "Added";
    return `${verb} weekly “${rule.title ?? rule.name}”`;
  }
  return summary(items, series, allDay);
}

const SHOWN = 5;

/** What K. did with the last request, or why it couldn't. */
export function PlanResult({ result, error, onDismiss, onEdit, onOpenItem, onViewCalendar }) {
  if (error) {
    return (
      <div className="plan plan-error" role="alert">
        <AlertIcon className="plan-error-icon" />
        <div className="plan-body">
          <p className="plan-title">K. couldn't plan that</p>
          <p className="plan-text">{error.message}</p>
          <div className="plan-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(error.prompt)}>
              Edit request
            </button>
          </div>
        </div>
        <button type="button" className="icon-btn icon-btn-sm" onClick={onDismiss} aria-label="Dismiss">
          <CloseIcon />
        </button>
      </div>
    );
  }

  const Item = onOpenItem ? "button" : "div";
  const allDay = result.allDay ?? [];
  const items = [...allDay, ...result.items].sort((a, b) => sortTime(a) - sortTime(b));

  return (
    <div className="plan plan-done" role="status">
      <div className="plan-body">
        <p className="plan-title">{closingLine(result)}</p>
        <p className="plan-quote">{result.prompt}</p>

        {items.length > 0 && (
          <ul className="plan-items">
            {items.slice(0, SHOWN).map((item) => {
              return (
                <li key={itemKey(item)}>
                  <Item
                    {...(onOpenItem ? { type: "button", onClick: () => onOpenItem(item) } : {})}
                    className={`plan-item plan-item-${item.category}`}
                  >
                    <span className="plan-item-when tabular">{when(item)}</span>
                    <span className="plan-item-name">
                      {isOccurrence(item) && <RepeatIcon size={12} />}
                      {item.name}
                    </span>
                  </Item>
                </li>
              );
            })}
            {items.length > SHOWN && <li className="plan-more">and {items.length - SHOWN} more</li>}
          </ul>
        )}

        {onViewCalendar && items.length > 0 && (
          <div className="plan-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onViewCalendar}>
              See it on the calendar
            </button>
          </div>
        )}
      </div>
      <button type="button" className="icon-btn icon-btn-sm" onClick={onDismiss} aria-label="Dismiss">
        <CloseIcon />
      </button>
    </div>
  );
}
