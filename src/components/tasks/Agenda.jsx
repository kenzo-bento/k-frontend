import TaskRow, { AllDayRow } from "./TaskRow";
import { coversDay, itemKey } from "../../lib/items";
import { addDays, addDaysKey, dayHeading, dayKey, formatDay, fromDateKey, isSameDay, startOfDay } from "../../lib/time";

// The agenda shows a week; a long all-day item is listed on each day of it.
const AGENDA_DAYS = 7;

function groupByDay(tasks, allDay, from) {
  const groups = new Map();
  const group = (key) => {
    if (!groups.has(key)) groups.set(key, { date: fromDateKey(key), tasks: [], allDay: [] });
    return groups.get(key);
  };
  // Today always has a place, even when it's empty.
  groups.set(dayKey(from), { date: from, tasks: [], allDay: [] });

  [...tasks]
    .filter((task) => task.start_time)
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
    .forEach((task) => group(dayKey(new Date(task.start_time))).tasks.push(task));

  // All-day items go on every day they cover, from ``from`` on.
  const first = dayKey(from);
  const last = addDaysKey(first, AGENDA_DAYS - 1);
  [...allDay]
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.name.localeCompare(b.name))
    .forEach((task) => {
      for (let key = task.start_date < first ? first : task.start_date; key <= last; key = addDaysKey(key, 1)) {
        if (!coversDay(task, key)) break;
        group(key).allDay.push(task);
      }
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

/**
 * The days from ``from``, grouped, earliest first. Each day lists its
 * all-day items (``allDay``) first, then its timed tasks. The day's
 * progress counts timed tasks only: it measures the plan for the day.
 */
export default function Agenda({ tasks, allDay = [], from, loading, onToggle, onOpen, recentKeys, pendingKeys }) {
  if (loading) return <LoadingAgenda />;

  const now = new Date();
  const groups = groupByDay(tasks, allDay, from);
  const tomorrow = addDays(startOfDay(now), 1);
  const later = groups.filter((group) => group.date >= tomorrow);

  return (
    <div className="agenda">
      {groups.map(({ date, tasks: dayTasks, allDay: dayAllDay }) => {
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

            {dayAllDay.length > 0 && (
              <ul className="rows rows-all-day" aria-label="All day">
                {dayAllDay.map((task) => (
                  <AllDayRow
                    key={itemKey(task)}
                    task={task}
                    onToggle={onToggle}
                    onOpen={onOpen}
                    isNew={recentKeys?.has(itemKey(task))}
                    pending={pendingKeys?.has(itemKey(task))}
                  />
                ))}
              </ul>
            )}

            {dayTasks.length === 0 ? (
              dayAllDay.length === 0 && (
              <p className="day-empty">
                {later.length > 0 ? "Nothing else on today." : "Nothing planned today. Tell K. what's coming up and it will find the time."}
              </p>
              )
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
