import { BellOffIcon, CheckIcon, FlagIcon, GoogleIcon, LockIcon, RepeatIcon } from "../icons";
import { isOccurrence } from "../../lib/items";
import { isImported } from "../../lib/tasks";
import { formatDateKeyRange, formatDuration, formatTime } from "../../lib/time";

/** An all-day item in the agenda: no time, a check, and what it is. */
export function AllDayRow({ task, onToggle, onOpen, isNew, pending }) {
  const done = task.completed ?? false;

  const facts = [];
  if (task.end_date !== task.start_date) facts.push({ key: "days", text: formatDateKeyRange(task.start_date, task.end_date) });
  if (task.priority >= 4) facts.push({ key: "priority", icon: <FlagIcon size={12} />, text: task.priority === 5 ? "Top priority" : "High priority", tone: "flag" });
  if (task.fixed) facts.push({ key: "fixed", icon: <LockIcon size={12} />, text: "Fixed" });
  if (isImported(task)) facts.push({ key: "google", icon: <GoogleIcon size={11} />, text: "Google" });
  if (task.reminder_enabled === false && !done) facts.push({ key: "reminder", icon: <BellOffIcon size={12} />, text: "No reminder" });

  return (
    <li
      className={["row", "row-all-day", `row-${task.category}`, done && "is-done", isNew && "is-new", !task.fixed && "is-flexible"]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="row-time tabular">
        <span className="row-start">All day</span>
      </span>

      <TaskCheck task={task} onToggle={onToggle} pending={pending} />

      <button type="button" className="row-main" onClick={() => onOpen(task)}>
        <span className="row-name">{task.name}</span>
        {facts.length > 0 && (
          <span className="row-facts">
            {facts.map((fact) => (
              <span key={fact.key} className={`row-fact${fact.tone ? ` row-fact-${fact.tone}` : ""}`}>
                {fact.icon}
                {fact.text}
              </span>
            ))}
          </span>
        )}
      </button>
    </li>
  );
}

/** The round check, filled with the category's highlighter when done. */
export function TaskCheck({ task, onToggle, pending }) {
  const done = task.completed ?? false;
  return (
    <button
      type="button"
      className={`check check-${task.category}${done ? " is-done" : ""}`}
      aria-label={done ? `Mark “${task.name}” not done` : `Mark “${task.name}” done`}
      aria-pressed={done}
      disabled={pending}
      onClick={(event) => {
        event.stopPropagation();
        onToggle(task);
      }}
    >
      <CheckIcon size={11} />
    </button>
  );
}

/**
 * One task in the agenda: when, done or not, and what it is. Only the facts
 * that change how to treat the task are shown; the rest is in the sheet.
 */
export default function TaskRow({ task, onToggle, onOpen, isNew, isPast, pending }) {
  const done = task.completed ?? false;
  const start = new Date(task.start_time);
  const end = new Date(task.end_time);
  const recurring = isOccurrence(task);

  const facts = [];
  if (task.priority >= 4) facts.push({ key: "priority", icon: <FlagIcon size={12} />, text: task.priority === 5 ? "Top priority" : "High priority", tone: "flag" });
  if (recurring) facts.push({ key: "repeat", icon: <RepeatIcon size={12} />, text: task.moved ? "Weekly, moved" : "Weekly" });
  if (task.fixed) facts.push({ key: "fixed", icon: <LockIcon size={12} />, text: "Fixed" });
  if (isImported(task)) facts.push({ key: "google", icon: <GoogleIcon size={11} />, text: "Google" });
  if (task.reminder_enabled === false && !done) facts.push({ key: "reminder", icon: <BellOffIcon size={12} />, text: "No reminder" });

  return (
    <li
      className={[
        "row",
        `row-${task.category}`,
        done && "is-done",
        isNew && "is-new",
        isPast && !done && "is-past",
        !task.fixed && "is-flexible",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="row-time tabular">
        <span className="row-start">{formatTime(start)}</span>
        <span className="row-dur">{formatDuration(start, end)}</span>
      </span>

      <TaskCheck task={task} onToggle={onToggle} pending={pending} />

      <button type="button" className="row-main" onClick={() => onOpen(task)}>
        <span className="row-name">{task.name}</span>
        {facts.length > 0 && (
          <span className="row-facts">
            {facts.map((fact) => (
              <span key={fact.key} className={`row-fact${fact.tone ? ` row-fact-${fact.tone}` : ""}`}>
                {fact.icon}
                {fact.text}
              </span>
            ))}
          </span>
        )}
      </button>
    </li>
  );
}
