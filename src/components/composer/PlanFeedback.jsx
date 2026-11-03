import { AlertIcon, CloseIcon, RepeatIcon } from "../icons";
import { itemKey, isOccurrence } from "../../lib/items";
import { dayHeading, formatTimeRange } from "../../lib/time";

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

function summary(items, series) {
  if (items.length === 0 && series.length === 0) return "Nothing needed to change for that.";
  const parts = [];
  if (items.length > 0) parts.push(`${items.length} ${items.length === 1 ? "task" : "tasks"}`);
  if (series.length > 0) parts.push(`${series.length} weekly ${series.length === 1 ? "series" : "series"}`);
  return `K. planned ${parts.join(" and ")}.`;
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
  const items = [...result.items].sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  return (
    <div className="plan plan-done" role="status">
      <div className="plan-body">
        <p className="plan-title">{summary(result.items, result.series)}</p>
        <p className="plan-quote">{result.prompt}</p>

        {items.length > 0 && (
          <ul className="plan-items">
            {items.slice(0, SHOWN).map((item) => {
              const start = new Date(item.start_time);
              const end = new Date(item.end_time);
              return (
                <li key={itemKey(item)}>
                  <Item
                    {...(onOpenItem ? { type: "button", onClick: () => onOpenItem(item) } : {})}
                    className={`plan-item plan-item-${item.category}`}
                  >
                    <span className="plan-item-when tabular">
                      {dayHeading(start)} {formatTimeRange(start, end)}
                    </span>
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
