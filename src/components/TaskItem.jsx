
const startTimeFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  hour: "numeric",
  minute: "2-digit",
});

function TaskItem({ task, onToggle }) {
  const isCompleted = task.completed ?? false;

  return (
    <div className={`task-item ${isCompleted ? "completed" : ""}`}>
      <button
        type="button"
        className="task-checkbox"
        aria-label={isCompleted ? "Mark incomplete" : "Mark complete"}
        aria-pressed={isCompleted}
        onClick={() => onToggle(task.id)}
      >
        {isCompleted && (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m5 12 4 4L19 6" />
          </svg>
        )}
      </button>

      <div className="task-item-content">
        <span className="task-name">{task.name}</span>
        {task.details && (
          <p className="task-details">{task.details}</p>
        )}
        {task.start_time && (
          <time className="task-time" dateTime={task.start_time}>
            {startTimeFormat.format(new Date(task.start_time))}
          </time>
        )}
      </div>
    </div>
  );
}

export default TaskItem;
