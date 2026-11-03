import { useEffect, useState } from "react";
import { isOccurrence, itemKey } from "../../lib/items";
import { clockMinutes, formatHour, formatTimeRange, isSameDay, startOfDay } from "../../lib/time";
import { CheckIcon, LockIcon, RepeatIcon } from "../icons";

const PX_PER_MIN = 0.8;

function minutesInto(day, date) {
  return Math.round((date - day) / 60000);
}

/** Side-by-side lanes for overlapping tasks: { [key]: { lane, lanes } }. */
function layoutLanes(tasks) {
  const placed = {};
  let cluster = [];
  let clusterEnd = 0;
  let laneEnds = [];

  function closeCluster() {
    const lanes = laneEnds.length;
    cluster.forEach((key) => (placed[key].lanes = lanes));
    cluster = [];
    laneEnds = [];
  }

  tasks.forEach((task) => {
    const start = new Date(task.start_time).getTime();
    const end = new Date(task.end_time).getTime();
    if (cluster.length && start >= clusterEnd) closeCluster();
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = end;
    clusterEnd = Math.max(clusterEnd, end);
    placed[itemKey(task)] = { lane, lanes: 1 };
    cluster.push(itemKey(task));
  });
  closeCluster();
  return placed;
}

/**
 * Today as a column of time: the shape of the day next to the list.
 * Spans the waking day from the profile, widened to fit every task.
 */
export default function DayTimeline({ tasks, profile, onOpen, recentKeys }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const day = startOfDay(now);
  const today = tasks
    .filter((task) => isSameDay(new Date(task.start_time), now))
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  const wake = profile?.wake_time ? clockMinutes(profile.wake_time) : 7 * 60;
  const sleepRaw = profile?.sleep_time ? clockMinutes(profile.sleep_time) : 23 * 60;
  const sleep = sleepRaw <= wake ? 24 * 60 : sleepRaw;

  let from = Math.floor(wake / 60) * 60;
  let to = Math.ceil(sleep / 60) * 60;
  today.forEach((task) => {
    from = Math.min(from, Math.floor(minutesInto(day, new Date(task.start_time)) / 60) * 60);
    to = Math.max(to, Math.min(24 * 60, Math.ceil(minutesInto(day, new Date(task.end_time)) / 60) * 60));
  });
  from = Math.max(0, from);

  const hours = [];
  for (let m = from; m <= to; m += 60) hours.push(m);

  const lanes = layoutLanes(today);
  const nowMin = minutesInto(day, now);
  const height = (to - from) * PX_PER_MIN;

  return (
    <section className="timeline" aria-label="Today's timeline">
      <h2 className="timeline-title">Today</h2>
      <div className="timeline-grid" style={{ height }}>
        {hours.map((m) => (
          <div key={m} className="timeline-hour" style={{ top: (m - from) * PX_PER_MIN }}>
            <span className="tabular">{formatHour(new Date(day.getTime() + m * 60000))}</span>
          </div>
        ))}

        {today.map((task) => {
          const start = new Date(task.start_time);
          const end = new Date(task.end_time);
          const top = (minutesInto(day, start) - from) * PX_PER_MIN;
          const h = Math.max(18, ((end - start) / 60000) * PX_PER_MIN - 2);
          const { lane, lanes: laneCount } = lanes[itemKey(task)];
          return (
            <button
              key={itemKey(task)}
              type="button"
              className={[
                "tl-event",
                `tl-${task.category}`,
                task.fixed ? "is-fixed" : "is-flexible",
                task.completed && "is-done",
                recentKeys?.has(itemKey(task)) && "is-new",
                h < 34 && "is-short",
              ]
                .filter(Boolean)
                .join(" ")}
              style={{
                top,
                height: h,
                left: `calc(var(--tl-gutter) + (100% - var(--tl-gutter)) * ${lane / laneCount})`,
                width: `calc((100% - var(--tl-gutter)) / ${laneCount} - 3px)`,
              }}
              onClick={() => onOpen(task)}
            >
              <span className="tl-name">
                {task.completed && <CheckIcon size={11} />}
                {isOccurrence(task) && <RepeatIcon size={11} />}
                {task.fixed && !task.completed && <LockIcon size={11} />}
                {task.name}
              </span>
              <span className="tl-time tabular">{formatTimeRange(start, end)}</span>
            </button>
          );
        })}

        {nowMin >= from && nowMin <= to && (
          <div className="timeline-now" style={{ top: (nowMin - from) * PX_PER_MIN }} aria-hidden="true" />
        )}
      </div>
      {today.length === 0 && <p className="timeline-empty">A clear day.</p>}
    </section>
  );
}
