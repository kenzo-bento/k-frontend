import { useEffect, useMemo, useState } from "react";
import FullCalendar, { useCalendarController } from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import Dialog from "../components/ui/Dialog";
import { useToast } from "../components/ui/Toast";
import TaskSheet from "../components/tasks/TaskSheet";
import AllDaySheet from "../components/tasks/AllDaySheet";
import EventContent from "../components/calendar/EventContent";
import { CalendarToolbar, DayStrip } from "../components/calendar/CalendarToolbar";
import { RepeatIcon } from "../components/icons";
import { modify_task } from "../components/services/task";
import { get_calendar } from "../components/services/calendar";
import { get_one_all_day, modify_all_day } from "../components/services/allDay";
import { apiJson } from "../lib/api";
import { modify_series, move_occurrence } from "../components/services/recurring";
import { useCalendarItems } from "../hooks/useCalendarItems";
import { usePlanner } from "../state/planner";
import { useSession } from "../state/session";
import { isAllDay, isOccurrence, itemKey, wallClock, weekday } from "../lib/items";
import { addDays, addDaysKey, clockMinutes, fromDateKey, nextHour, toDateKey } from "../lib/time";

import "@fullcalendar/react/skeleton.css";
import "../styles/calendar.css";

const hourLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric" });

const PHONE = "(max-width: 767px)";

// A week of columns is unreadable on a phone; start narrow screens on a day.
const INITIAL_VIEW =
  typeof window !== "undefined" && window.matchMedia(PHONE).matches ? "timeGridDay" : "timeGridWeek";

// Open the day a little before now so the current time is in view.
function initialScrollTime() {
  const hour = Math.max(0, new Date().getHours() - 2);
  return `${String(hour).padStart(2, "0")}:00:00`;
}

function hhmm(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** The waking day from the profile; the rest of the lane is shaded. */
function wakingHours(profile) {
  if (!profile?.wake_time || !profile?.sleep_time) return false;
  const wake = clockMinutes(profile.wake_time);
  let sleep = clockMinutes(profile.sleep_time);
  // Going to sleep after midnight: the waking day runs into the next one.
  if (sleep <= wake) sleep += 24 * 60;
  return { daysOfWeek: [0, 1, 2, 3, 4, 5, 6], startTime: hhmm(wake), endTime: hhmm(Math.min(sleep, 24 * 60)) };
}

const rangeFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

/** "Nov 1 – 7" for the visible days. */
function weekRange(start, end) {
  const last = new Date(end.getTime() - 86400000);
  try {
    return rangeFormat.formatRange(start, last);
  } catch {
    return `${rangeFormat.format(start)} – ${rangeFormat.format(last)}`;
  }
}

/** Classes for an event's start/end resize edge, or none when it can't resize. */
function resizerClass(resizable, selected, edge) {
  if (!resizable) return "";
  return `cal-resizer is-${edge}${selected ? " is-touch" : ""}`;
}

function isTyping(target) {
  return target.closest?.("input, textarea, select, [contenteditable='true'], dialog");
}

export default function CalendarPage() {
  const controller = useCalendarController();
  const toast = useToast();
  const planner = usePlanner();
  const { profile } = useSession();
  const [range, setRange] = useState(null);
  const [subtitle, setSubtitle] = useState("");
  const [viewType, setViewType] = useState(INITIAL_VIEW);
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(null);
  // A new all-day task's draft: { name?, start_date, end_date, ... }.
  const [creatingAllDay, setCreatingAllDay] = useState(null);
  // A dragged occurrence waiting for "this event only / all events".
  const [pendingMove, setPendingMove] = useState(null);
  const [scrollTime] = useState(initialScrollTime);
  const { items, allDay, loading, error, clearError, merge, remove, reload } = useCalendarItems(range);

  useEffect(() => {
    if (!error) return;
    toast.error(error);
    clearError();
  }, [error, toast, clearError]);

  // A tapped reminder links here as /calendar?task=12,
  // /calendar?occurrence=3:2026-11-05 or /calendar?all_day=7: go to that
  // day and open the item.
  useEffect(() => {
    async function openFromUrl() {
      const params = new URLSearchParams(window.location.search);
      const taskId = params.get("task");
      const occurrence = params.get("occurrence");
      const allDayId = params.get("all_day");
      if (!taskId && !occurrence && !allDayId) return;
      window.history.replaceState(null, "", "/calendar");

      try {
        let item = null;
        if (allDayId) {
          item = { ...(await get_one_all_day({ id: allDayId })), kind: "all_day" };
          controller.gotoDate(fromDateKey(item.start_date));
          setOpen(item);
          return;
        }
        if (taskId) {
          item = { ...(await apiJson(`/task/${encodeURIComponent(taskId)}`)), kind: "task" };
        } else {
          const [ruleId, day] = occurrence.split(":");
          const midnight = new Date(`${day}T00:00:00Z`);
          // A day either side covers every timezone.
          const items = await get_calendar({
            start: new Date(midnight.getTime() - 86400000),
            end: new Date(midnight.getTime() + 2 * 86400000),
          });
          item = items.find((i) => String(i.recurring_task_id) === ruleId && i.occurrence_date === day) ?? null;
        }
        if (!item) {
          toast.error("That task is no longer on your calendar.");
          return;
        }
        controller.gotoDate(new Date(item.start_time));
        setOpen(item);
      } catch {
        toast.error("That task is no longer on your calendar.");
      }
    }

    openFromUrl();
    window.addEventListener("k:open-item", openFromUrl);
    return () => window.removeEventListener("k:open-item", openFromUrl);
  }, [controller, toast]);

  // T for today, arrows to move, outside of text fields.
  useEffect(() => {
    function handleKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      if (event.key === "t" || event.key === "T") controller.today();
      else if (event.key === "ArrowLeft") controller.prev();
      else if (event.key === "ArrowRight") controller.next();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [controller]);

  const events = useMemo(
    () => [
      ...items
        .filter((task) => task.start_time)
        .map((task) => ({
          id: itemKey(task),
          title: task.name,
          start: task.start_time,
          end: task.end_time ?? undefined,
          extendedProps: { task, recent: planner.recentKeys.has(itemKey(task)) },
        })),
      // All-day ends are inclusive in the API, exclusive in FullCalendar.
      // Local Dates, so the days stay the user's days.
      ...allDay.map((task) => ({
        id: itemKey(task),
        title: task.name,
        allDay: true,
        start: fromDateKey(task.start_date),
        end: fromDateKey(addDaysKey(task.end_date, 1)),
        extendedProps: { task, recent: planner.recentKeys.has(itemKey(task)) },
      })),
    ],
    [items, allDay, planner.recentKeys]
  );

  const businessHours = useMemo(() => wakingHours(profile), [profile]);

  // Dragging or resizing an event reschedules the task. For a recurring
  // occurrence, ask first whether to move this event or the whole series.
  async function handleMove(info) {
    const task = info.event.extendedProps.task;
    const start = info.event.start;

    if (isAllDay(task)) {
      // Dragging shifts both days; resizing moves the last day. The
      // event's end is the day after the last one.
      const startDate = toDateKey(start);
      const endDate = info.event.end ? toDateKey(addDays(info.event.end, -1)) : startDate;
      try {
        const saved = await modify_all_day({ id: task.id, changes: { start_date: startDate, end_date: endDate } });
        merge([{ ...task, ...saved, kind: "all_day" }]);
      } catch (err) {
        info.revert();
        toast.error(err.message || "That couldn't be moved.");
      }
      return;
    }

    const end = info.event.end ?? new Date(start.getTime() + 3600000);

    if (isOccurrence(task)) {
      setPendingMove({ task, start, end, revert: info.revert });
      return;
    }

    try {
      const saved = await modify_task({
        id: task.id,
        task: { start_time: start.toISOString(), end_time: end.toISOString(), fixed: task.fixed },
      });
      merge([{ ...task, ...saved, kind: "task" }]);
    } catch (err) {
      info.revert();
      toast.error(err.message || "The task couldn't be moved.");
    }
  }

  async function applyMove(scope) {
    const { task, start, end, revert } = pendingMove;
    setPendingMove(null);

    try {
      if (scope === "one") {
        merge([await move_occurrence({ item: task, start, end })]);
      } else {
        await modify_series({
          id: task.recurring_task_id,
          changes: { day_of_week: weekday(start), start_time: wallClock(start), end_time: wallClock(end) },
        });
        reload();
      }
      toast.success(scope === "one" ? "Event moved" : "Series moved");
    } catch (err) {
      revert();
      toast.error(err.message || "The event couldn't be moved.");
    }
  }

  function cancelMove() {
    pendingMove?.revert();
    setPendingMove(null);
  }

  function changeView(id) {
    controller.changeView(id);
    setViewType(id);
  }

  function newTask() {
    const start = nextHour();
    setCreating({ start, end: new Date(start.getTime() + 3600000) });
  }

  return (
    <main className={`page cal-page cal-page-${viewType}`}>
      <CalendarToolbar
        range={range}
        viewType={viewType}
        loading={loading}
        subtitle={subtitle}
        onToday={() => controller.today()}
        onPrev={() => controller.prev()}
        onNext={() => controller.next()}
        onView={changeView}
        onNew={newTask}
      />

      {viewType === "timeGridDay" && <DayStrip date={range?.start} onPick={(day) => controller.gotoDate(day)} />}

      <div className={`cal cal-${viewType}`}>
        <FullCalendar
          controller={controller}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView={INITIAL_VIEW}
          headerToolbar={false}
          height="100%"
          events={events}
          businessHours={businessHours}
          datesSet={(info) => {
            setSubtitle(weekRange(info.start, info.end));
            setViewType(info.view.type);
            setRange((current) =>
              current && current.start.getTime() === info.start.getTime() && current.end.getTime() === info.end.getTime()
                ? current
                : { start: info.start, end: info.end }
            );
          }}
          // The whole day, midnight to midnight; it scrolls instead of truncating.
          slotMinTime="00:00:00"
          slotMaxTime="24:00:00"
          scrollTime={scrollTime}
          scrollTimeReset={false}
          slotDuration="00:30:00"
          slotLabelInterval="01:00:00"
          allDaySlot
          allDayText="All day"
          allDayHeaderClass="cal-all-day-header"
          // Timed and all-day items live in different places; moving one
          // into the other's row isn't supported.
          eventAllow={(span, moving) => !moving || span.allDay === moving.allDay}
          nowIndicator
          expandRows={false}
          slotEventOverlap={false}
          eventMinHeight={20}
          eventShortHeight={34}
          dayMaxEvents={3}
          editable
          selectable
          selectMirror
          // Touch: hold an event briefly to pick it up (FullCalendar's
          // default is a full second); creating by drag waits a bit longer
          // so scrolling the day doesn't start a selection.
          eventLongPressDelay={300}
          selectLongPressDelay={500}
          // Without a theme FullCalendar renders no resize handles; these
          // classes are what make the edges exist. Touch shows a grab dot on
          // the picked-up event; a mouse gets an invisible edge strip.
          columnEventBeforeClass={(arg) => resizerClass(arg.isStartResizable, arg.isSelected, "start")}
          columnEventAfterClass={(arg) => resizerClass(arg.isEndResizable, arg.isSelected, "end")}
          rowEventBeforeClass={(arg) => resizerClass(arg.isStartResizable, arg.isSelected, "start")}
          rowEventAfterClass={(arg) => resizerClass(arg.isEndResizable, arg.isSelected, "end")}
          eventDrop={handleMove}
          eventResize={handleMove}
          eventClick={(info) => setOpen(info.event.extendedProps.task)}
          select={(info) => {
            if (info.allDay) {
              // Month cells and the all-day row select whole days.
              setCreatingAllDay({
                start_date: toDateKey(info.start),
                end_date: toDateKey(addDays(info.end, -1)),
              });
            } else {
              setCreating({ start: info.start, end: info.end });
            }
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
                <span className="cal-dom tabular display">{arg.dayNumberText}</span>
              </span>
            )
          }
          slotHeaderContent={(arg) => (
            <span className="cal-hour tabular">{arg.date.getHours() === 0 ? "" : hourLabel.format(arg.date)}</span>
          )}
          dayCellTopContent={(arg) => (
            <span className={`cal-month-day tabular${arg.isToday ? " is-today" : ""}`}>{arg.dayNumberText}</span>
          )}
          viewClass="cal-view"
          tableHeaderClass="cal-table-header"
          dayHeaderClass={(arg) => `cal-day-header${arg.isToday ? " is-today" : ""}`}
          slotHeaderClass="cal-slot-header"
          slotHeaderInnerClass="cal-slot-header-inner"
          slotLaneClass={(arg) => `cal-slot-lane${arg.date?.getMinutes?.() === 30 ? " is-half" : ""}`}
          dayLaneClass={(arg) => `cal-day-lane${arg.isToday ? " is-today" : ""}${arg.isPast ? " is-past" : ""}`}
          dayCellClass={(arg) => `cal-day-cell${arg.isToday ? " is-today" : ""}${arg.isOther ? " is-other" : ""}`}
          nonBusinessHoursClass="cal-night"
          eventClass={(arg) => {
            const { task, recent } = arg.event.extendedProps;
            // The selection placeholder has no task (see EventContent).
            if (!task) return ["cal-event", "is-selection", arg.isMirror && "is-mirror"].filter(Boolean).join(" ");
            return [
              "cal-event",
              isAllDay(task) && "is-all-day",
              `cat-${task.category ?? "work"}`,
              task.fixed ? "is-fixed" : "is-flexible",
              task.completed && "is-done",
              recent && "is-new",
              arg.isMirror && "is-mirror",
              arg.isSelected && "is-picked",
            ]
              .filter(Boolean)
              .join(" ");
          }}
          nowIndicatorLineClass="cal-now-line"
          nowIndicatorHeaderClass="cal-now-header"
          moreLinkClass="cal-more"
          popoverClass="cal-popover"
        />
      </div>

      {open &&
        (isAllDay(open) ? (
          <AllDaySheet
            task={open}
            onClose={() => setOpen(null)}
            onSaved={(saved) => merge([saved])}
            onDeleted={remove}
          />
        ) : (
          <TaskSheet
            task={open}
            onClose={() => setOpen(null)}
            onSaved={(saved) => merge([saved])}
            onDeleted={remove}
            onChanged={reload}
          />
        ))}

      {creating && (
        <TaskSheet
          range={creating}
          onClose={() => setCreating(null)}
          onCreated={(created) => merge([created])}
          onAllDay={(draft) => {
            setCreating(null);
            setCreatingAllDay(draft);
          }}
        />
      )}

      {creatingAllDay && (
        <AllDaySheet
          draft={creatingAllDay}
          onClose={() => setCreatingAllDay(null)}
          onCreated={(created) => merge([created])}
        />
      )}

      {pendingMove && (
        <Dialog
          title="Move a repeating event"
          onClose={cancelMove}
          width={440}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={cancelMove}>
                Cancel
              </button>
              <span className="spacer" />
              <button type="button" className="btn btn-secondary" onClick={() => applyMove("one")}>
                This event
              </button>
              <button type="button" className="btn btn-primary" onClick={() => applyMove("all")}>
                All events
              </button>
            </>
          }
        >
          <p className="dialog-text">
            <RepeatIcon size={14} />
            <span>
              “{pendingMove.task.name}” repeats every week. Moving every event changes the series from today on.
            </span>
          </p>
        </Dialog>
      )}
    </main>
  );
}
