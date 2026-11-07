import { CheckIcon, LockIcon, RepeatIcon } from "../icons";
import { isAllDay, isOccurrence } from "../../lib/items";
import { formatDateKeyRange, formatDuration, formatTimeRange } from "../../lib/time";

const compactTime = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

function Glyphs({ task }) {
  return (
    <>
      {task.completed && <CheckIcon size={11} className="ev-glyph" />}
      {!task.completed && task.fixed && <LockIcon size={10} className="ev-glyph" />}
      {isOccurrence(task) && <RepeatIcon size={10} className="ev-glyph" />}
    </>
  );
}

function describe(task, start, end) {
  const parts = [task.name, formatTimeRange(start, end)];
  parts.push(task.fixed ? "Fixed" : "Flexible");
  if (isOccurrence(task)) parts.push("Repeats weekly");
  if (task.completed) parts.push("Done");
  return parts.join(", ");
}

function describeAllDay(task) {
  const parts = [task.name, `${formatDateKeyRange(task.start_date, task.end_date)}, all day`];
  if (task.fixed) parts.push("Fixed");
  if (task.completed) parts.push("Done");
  return parts.join(", ");
}

/** What a task shows inside its calendar block, by how much room it has. */
export default function EventContent({ event, view }) {
  const task = event.extendedProps.task;

  // All-day bars (the all-day row, and across month cells): one line, no time.
  if (isAllDay(task) || (!task && event.allDay)) {
    if (!task) {
      return (
        <span className="ev ev-all-day ev-selection">
          <span className="ev-title">New all-day task</span>
        </span>
      );
    }
    return (
      <span className="ev ev-all-day" title={describeAllDay(task)}>
        <span className="ev-title">
          <Glyphs task={task} />
          {task.name}
        </span>
      </span>
    );
  }

  const start = event.start;
  const end = event.end ?? new Date(start.getTime() + 3600000);
  const minutes = (end - start) / 60000;

  // The placeholder FullCalendar draws while a time range is being selected
  // (selectMirror) carries no task: show it as the task about to be made.
  if (!task) {
    return (
      <span className={`ev ev-selection${minutes <= 30 ? " ev-short" : ""}`}>
        <span className="ev-title">New task</span>
        <span className="ev-time tabular">{formatTimeRange(start, end)}</span>
      </span>
    );
  }

  const label = describe(task, start, end);

  if (view.type === "dayGridMonth") {
    return (
      <span className="ev-chip" title={label}>
        <span className="ev-chip-swatch" aria-hidden="true" />
        <span className="ev-chip-time tabular">{compactTime.format(start).replace(":00", "")}</span>
        <span className="ev-chip-title">{task.name}</span>
      </span>
    );
  }

  if (minutes <= 30) {
    return (
      <span className="ev ev-short" title={label}>
        <span className="ev-title">
          <Glyphs task={task} />
          {task.name}
        </span>
        <span className="ev-time tabular">{compactTime.format(start)}</span>
      </span>
    );
  }

  return (
    <span className={`ev${minutes >= 75 ? " ev-tall" : ""}`} title={label}>
      <span className="ev-title">
        <Glyphs task={task} />
        {task.name}
      </span>
      <span className="ev-time tabular">
        {formatTimeRange(start, end)}
        {minutes >= 90 && <span className="ev-dur"> {formatDuration(start, end)}</span>}
      </span>
      {task.moved && minutes >= 90 && <span className="ev-note">Moved this week</span>}
    </span>
  );
}
