import { CheckIcon, LockIcon, PencilIcon } from "./icons";
import { formatDuration, formatTimeRange } from "../lib/time";

/** One row of the agenda: time, completion, name and what kind of task it is. */
function TaskItem({ task, onToggle, onOpen }) {
  const isCompleted = task.completed ?? false;
  const start = new Date(task.start_time);
  const end = task.end_time ? new Date(task.end_time) : null;

  return (
    <li className={`task-row${isCompleted ? " is-done" : ""}`}>
      <span className="task-time tabular">
        <span>{formatTimeRange(start, end)}</span>
        {end && <span className="task-duration">{formatDuration(start, end)}</span>}
      </span>

      <button
        type="button"
        className={`task-check task-check-${task.category}`}
        aria-label={isCompleted ? `Mark "${task.name}" incomplete` : `Mark "${task.name}" complete`}
        aria-pressed={isCompleted}
        onClick={() => onToggle(task)}
      >
        {isCompleted && <CheckIcon size={12} />}
      </button>

      <button type="button" className="task-main" onClick={() => onOpen(task)}>
        <span className="task-name">{task.name}</span>
        <span className="task-tags">
          {task.priority >= 4 && <span className="badge badge-high">High priority</span>}
          {task.fixed && (
            <span className="badge" title="Fixed: K. won't move this">
              <LockIcon size={11} />
              Fixed
            </span>
          )}
          <span className={`badge badge-${task.category}`}>
            <span className="dot" />
            {task.category === "personal" ? "Personal" : "Work"}
          </span>
        </span>
      </button>

      <button
        type="button"
        className="btn btn-ghost btn-icon btn-sm task-edit"
        onClick={() => onOpen(task)}
        aria-label={`Edit "${task.name}"`}
      >
        <PencilIcon />
      </button>
    </li>
  );
}

export default TaskItem;
