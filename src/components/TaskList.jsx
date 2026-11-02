import TaskItem from "./TaskItem";
import { CalendarIcon } from "./icons";
import { dayHeading, dayKey, formatDay } from "../lib/time";

function groupByDay(tasks) {
  const groups = new Map();

  [...tasks]
    .filter((task) => task.start_time)
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
    .forEach((task) => {
      const start = new Date(task.start_time);
      const key = dayKey(start);
      if (!groups.has(key)) groups.set(key, { date: start, tasks: [] });
      groups.get(key).tasks.push(task);
    });

  return [...groups.values()];
}

function LoadingRows() {
  return (
    <div className="agenda" aria-busy="true" aria-label="Loading tasks">
      {[0, 1].map((group) => (
        <section className="agenda-day" key={group}>
          <div className="skeleton" style={{ width: 120, height: 14, marginBottom: 14 }} />
          {[0, 1, 2].map((row) => (
            <div className="task-row task-row-skeleton" key={row}>
              <div className="skeleton" style={{ width: 96, height: 12 }} />
              <div className="skeleton" style={{ width: 16, height: 16, borderRadius: 999 }} />
              <div className="skeleton" style={{ width: `${55 - row * 12}%`, height: 12 }} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

/** The next seven days, grouped by day. */
function TaskList({ tasks, isLoading, onToggleTask, onOpenTask }) {
  if (isLoading) return <LoadingRows />;

  if (tasks.length === 0) {
    return (
      <div className="empty">
        <span className="empty-icon">
          <CalendarIcon size={20} />
        </span>
        <p className="empty-title">Nothing planned for the next 7 days</p>
        <p className="empty-text">
          Describe what you need to do above and K. will find time for it.
        </p>
      </div>
    );
  }

  return (
    <div className="agenda">
      {groupByDay(tasks).map(({ date, tasks: dayTasks }) => {
        const done = dayTasks.filter((task) => task.completed).length;

        return (
          <section className="agenda-day" key={dayKey(date)}>
            <header className="agenda-day-header">
              <h2>{dayHeading(date)}</h2>
              <span className="agenda-day-date">{formatDay(date)}</span>
              <span className="agenda-day-count tabular">
                {done > 0 ? `${done}/${dayTasks.length} done` : `${dayTasks.length} ${dayTasks.length === 1 ? "task" : "tasks"}`}
              </span>
            </header>

            <ul className="task-rows">
              {dayTasks.map((task) => (
                <TaskItem key={task.id} task={task} onToggle={onToggleTask} onOpen={onOpenTask} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default TaskList;
