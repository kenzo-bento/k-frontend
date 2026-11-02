import { useEffect, useMemo, useState } from "react";
import FullCalendar, { useCalendarController } from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import TaskEditor from "../components/TaskEditor";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, LockIcon, PlusIcon } from "../components/icons";
import { get_tasks, modify_task } from "../components/services/task";
import { formatTimeRange, nextHour } from "../lib/time";

import "@fullcalendar/react/skeleton.css";
import "../styles/calendar.css";

const VIEWS = [
  { id: "timeGridDay", label: "Day" },
  { id: "timeGridWeek", label: "Week" },
  { id: "dayGridMonth", label: "Month" },
];

const hourLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric" });

// A week of columns is unreadable on a phone; start narrow screens on a day.
const INITIAL_VIEW =
  typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches
    ? "timeGridDay"
    : "timeGridWeek";

// Open the day a little before now so the current time is in view.
function initialScrollTime() {
  const hour = Math.max(0, new Date().getHours() - 2);
  return `${String(hour).padStart(2, "0")}:00:00`;
}

function toEvent(task) {
  return {
    id: String(task.id),
    title: task.name,
    start: task.start_time,
    end: task.end_time ?? undefined,
    extendedProps: { task },
  };
}

function EventContent({ event, view }) {
  const task = event.extendedProps.task;
  const isMonth = view.type === "dayGridMonth";
  const start = event.start;
  const end = event.end;
  const minutes = end ? (end - start) / 60000 : 60;

  if (isMonth) {
    return (
      <span className="cal-chip" title={`${event.title}\n${formatTimeRange(start, end)}`}>
        <span className="cal-chip-dot" />
        <span className="cal-chip-time tabular">{formatTimeRange(start).replace(/:00/, "")}</span>
        <span className="cal-chip-title">{event.title}</span>
      </span>
    );
  }

  return (
    <span
      className={`cal-event-body${minutes <= 30 ? " is-short" : ""}`}
      title={`${event.title}\n${formatTimeRange(start, end)}`}
    >
      <span className="cal-event-title">
        {task?.fixed && <LockIcon size={10} className="cal-event-lock" />}
        {event.title}
      </span>
      <span className="cal-event-time tabular">{formatTimeRange(start, end)}</span>
    </span>
  );
}

export default function CalendarPage({ token }) {
  const controller = useCalendarController();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [viewType, setViewType] = useState(INITIAL_VIEW);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(null);
  const [scrollTime] = useState(initialScrollTime);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function loadTasks() {
      setLoading(true);
      setError("");

      try {
        const data = await get_tasks(token);
        if (!cancelled) setTasks(Array.isArray(data) ? data : []);
      } catch (err) {
        if (!cancelled) setError(err.message ?? "Could not load your tasks.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTasks();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const events = useMemo(
    () => tasks.filter((task) => task.start_time).map(toEvent),
    [tasks]
  );

  function mergeTasks(changed) {
    setTasks((current) => {
      const byId = new Map(current.map((task) => [task.id, task]));
      changed.forEach((task) => byId.set(task.id, task));
      return [...byId.values()];
    });
  }

  // Dragging or resizing an event reschedules the task.
  async function handleMove(info) {
    const task = info.event.extendedProps.task;
    const start = info.event.start;
    const end = info.event.end ?? new Date(start.getTime() + 3600000);

    try {
      const saved = await modify_task({
        id: task.id,
        token,
        task: { start_time: start.toISOString(), end_time: end.toISOString(), fixed: task.fixed },
      });
      mergeTasks([saved]);
    } catch (err) {
      info.revert();
      setError(err.message || "Could not move the task.");
    }
  }

  function changeView(id) {
    controller.changeView(id);
    setViewType(id);
  }

  return (
    <main className="page page-calendar">
      <header className="page-header cal-toolbar">
        <div className="cal-toolbar-left">
          <h1 className="cal-title">{title}</h1>
          {loading && <span className="spinner cal-loading" aria-label="Loading tasks" />}
        </div>

        <div className="cal-toolbar-right">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => controller.today()}>
            Today
          </button>
          <div className="cal-nav">
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              onClick={() => controller.prev()}
              aria-label="Previous"
            >
              <ChevronLeftIcon />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              onClick={() => controller.next()}
              aria-label="Next"
            >
              <ChevronRightIcon />
            </button>
          </div>

          <div className="segmented" role="group" aria-label="View">
            {VIEWS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={viewType === id} onClick={() => changeView(id)}>
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm cal-new"
            onClick={() => {
              const start = nextHour();
              setCreating({ start, end: new Date(start.getTime() + 3600000) });
            }}
            aria-label="New task"
          >
            <PlusIcon />
            <span className="cal-new-label">New</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="cal-error notice notice-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => setError("")} aria-label="Dismiss">
            <CloseIcon />
          </button>
        </div>
      )}

      <div className={`cal cal-${viewType}`}>
        <FullCalendar
          controller={controller}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView={INITIAL_VIEW}
          headerToolbar={false}
          height="100%"
          events={events}
          datesSet={(info) => {
            setTitle(info.view.title);
            setViewType(info.view.type);
          }}
          // The whole day, midnight to midnight; it scrolls instead of truncating.
          slotMinTime="00:00:00"
          slotMaxTime="24:00:00"
          scrollTime={scrollTime}
          scrollTimeReset={false}
          slotDuration="00:30:00"
          slotLabelInterval="01:00:00"
          allDaySlot={false}
          nowIndicator
          expandRows={false}
          slotEventOverlap={false}
          eventMinHeight={22}
          eventShortHeight={36}
          dayMaxEvents={4}
          editable
          selectable
          selectMirror
          eventDrop={handleMove}
          eventResize={handleMove}
          eventClick={(info) => setEditing(info.event.extendedProps.task)}
          select={(info) => {
            setCreating({ start: info.start, end: info.end });
            info.view.calendar?.unselect?.();
          }}
          eventContent={(arg) => <EventContent event={arg.event} view={arg.view} />}
          // Header and month-cell dates are UTC "markers", so use the texts
          // FullCalendar has already localized rather than formatting dates.
          dayHeaderFormat={{ weekday: "short", day: "numeric" }}
          dayHeaderContent={(arg) =>
            arg.view.type === "dayGridMonth" ? (
              <span className="cal-dow">{arg.weekdayText}</span>
            ) : (
              <span className={`cal-day-head${arg.isToday ? " is-today" : ""}`}>
                <span className="cal-dow">{arg.weekdayText}</span>
                <span className="cal-dom tabular">{arg.dayNumberText}</span>
              </span>
            )
          }
          slotHeaderContent={(arg) => (
            <span className="cal-hour tabular">{arg.date.getHours() === 0 ? "" : hourLabel.format(arg.date)}</span>
          )}
          dayCellTopContent={(arg) => (
            <span className={`cal-month-day tabular${arg.isToday ? " is-today" : ""}`}>
              {arg.dayNumberText}
            </span>
          )}
          viewClass="cal-view"
          tableHeaderClass="cal-table-header"
          dayHeaderClass={(arg) => `cal-day-header${arg.isToday ? " is-today" : ""}`}
          slotHeaderClass="cal-slot-header"
          slotHeaderInnerClass="cal-slot-header-inner"
          slotLaneClass={(arg) => `cal-slot-lane${arg.date?.getMinutes?.() === 30 ? " is-half" : ""}`}
          dayLaneClass={(arg) => `cal-day-lane${arg.isToday ? " is-today" : ""}${arg.isPast ? " is-past" : ""}`}
          dayCellClass={(arg) => `cal-day-cell${arg.isToday ? " is-today" : ""}${arg.isOther ? " is-other" : ""}`}
          eventClass={(arg) => {
            const task = arg.event.extendedProps.task;
            return [
              "cal-event",
              `cal-event-${task?.category ?? "work"}`,
              task?.completed ? "is-done" : "",
              arg.isMirror ? "is-mirror" : "",
            ].join(" ");
          }}
          nowIndicatorLineClass="cal-now-line"
          nowIndicatorHeaderClass="cal-now-header"
          moreLinkClass="cal-more"
        />
      </div>

      {editing && (
        <TaskEditor
          task={editing}
          token={token}
          onClose={() => setEditing(null)}
          onSaved={(saved) => mergeTasks([saved])}
          onDeleted={(id) => setTasks((current) => current.filter((task) => task.id !== id))}
        />
      )}

      {creating && (
        <TaskEditor
          range={creating}
          token={token}
          onClose={() => setCreating(null)}
          onCreated={(created) => mergeTasks([created])}
        />
      )}
    </main>
  );
}
