import { useEffect, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import classicThemePlugin from "@fullcalendar/react/themes/classic";
import { get_tasks } from "../components/services/task";

import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";

export default function CalendarPage({ token }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function loadTasks() {
      setLoading(true);
      setError("");

      try {
        const tasks = await get_tasks(token);

        if (cancelled) return;

        const list = Array.isArray(tasks) ? tasks : [];

        setEvents(
          list
            .filter((task) => task.start_time)
            .map((task) => ({
              id: String(task.id),
              title: task.name,
              start: task.start_time,
              end: task.end_time ?? undefined,
            }))
        );
      } catch (err) {
        if (!cancelled) {
          setError(err.message ?? "Could not load your tasks.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTasks();

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="calendar-page">
      {error && (
        <p className="calendar-note" role="alert">
          {error}
        </p>
      )}
      {loading && <p className="calendar-note">Loading tasks...</p>}
      {!token && (
        <p className="calendar-note">
          Sign in to see your tasks on the calendar.
        </p>
      )}

      <div className="calendar-card">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, classicThemePlugin]}
          initialView="timeGridWeek"
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "timeGridDay,timeGridWeek,dayGridMonth",
          }}
          events={events}
          height="auto"
          allDaySlot={false}
          slotMinTime="08:00:00"
          slotMaxTime="22:00:00"
          nowIndicator
        />
      </div>
    </div>
  );
}
