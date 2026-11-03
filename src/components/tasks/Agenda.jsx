import TaskRow from "./TaskRow";
import { itemKey } from "../../lib/items";
import { addDays, dayHeading, dayKey, formatDay, isSameDay, startOfDay } from "../../lib/time";

function groupByDay(tasks, from) {
  const groups = new Map();
  // Today always has a place, even when it's empty.
  groups.set(dayKey(from), { date: from, tasks: [] });

  [...tasks]
    .filter((task) => task.start_time)
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
    .forEach((task) => {
      const start = new Date(task.start_time);
      const key = dayKey(start);
      if (!groups.has(key)) groups.set(key, { date: startOfDay(start), tasks: [] });
      groups.get(key).tasks.push(task);
    });

  return [...groups.values()].sort((a, b) => a.date - b.date);
}

function LoadingAgenda() {
  return (
    <div className="agenda" aria-busy="true" aria-label="Loading your week">
      {[0, 1].map((group) => (
        <section className="day" key={group}>
          <div className="skeleton" style={{ width: 140, height: 18, marginBottom: 16 }} />
          {[0, 1, 2].map((row) => (
            <div className="row row-skeleton" key={row}>
              <div className="skeleton" style={{ width: 56, height: 12 }} />
              <div className="skeleton" style={{ width: 18, height: 18, borderRadius: 999 }} />
              <div className="skeleton" style={{ width: `${60 - row * 14}%`, height: 13 }} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function DayProgress({ done, total }) {
  if (total === 0) return null;
  return (
    <span className="day-progress tabular" aria-label={`${done} of ${total} done`}>
      <span className="day-progress-bar" aria-hidden="true">
        <span style={{ width: `${(done / total) * 100}%` }} />
      </span>
      {done}/{total}
    </span>
  );
}

/** The days from ``from``, grouped, earliest first. */
export default function Agenda({ tasks, from, loading, onToggle, onOpen, recentKeys, pendingKeys }) {
  if (loading) return <LoadingAgenda />;

  const now = new Date();
  const groups = groupByDay(tasks, from);
  const tomorrow = addDays(startOfDay(now), 1);
  const later = groups.filter((group) => group.date >= tomorrow);

  return (
    <div className="agenda">
      {groups.map(({ date, tasks: dayTasks }) => {
        const done = dayTasks.filter((task) => task.completed).length;
        const today = isSameDay(date, now);

        return (
          <section className={`day${today ? " is-today" : ""}`} key={dayKey(date)} aria-labelledby={`day-${dayKey(date)}`}>
            <header className="day-header">
              <h2 id={`day-${dayKey(date)}`} className="day-name display">
                {dayHeading(date)}
              </h2>
              <span className="day-date">{formatDay(date)}</span>
              <DayProgress done={done} total={dayTasks.length} />
            </header>

            {dayTasks.length === 0 ? (
              <p className="day-empty">
                {later.length > 0 ? "Nothing else on today." : "Nothing planned today. Tell K. what's coming up and it will find the time."}
              </p>
            ) : (
              <ul className="rows">
                {dayTasks.map((task) => (
                  <TaskRow
                    key={itemKey(task)}
                    task={task}
                    onToggle={onToggle}
                    onOpen={onOpen}
                    isNew={recentKeys?.has(itemKey(task))}
                    isPast={new Date(task.end_time) < now}
                    pending={pendingKeys?.has(itemKey(task))}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {later.length === 0 && (
        <p className="agenda-end">Nothing planned for the rest of the week yet.</p>
      )}
    </div>
  );
}
