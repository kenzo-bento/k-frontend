import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "../icons";
import { Segmented, Spinner } from "../ui/controls";
import { addDays, dayKey, isSameDay } from "../../lib/time";

const VIEWS = [
  { value: "timeGridDay", label: "Day" },
  { value: "timeGridWeek", label: "Week" },
  { value: "dayGridMonth", label: "Month" },
];

const monthYear = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const stripDow = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
const stripDowLong = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const dayTitle = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

function Legend() {
  return (
    <div className="cal-legend" aria-label="Legend">
      <span className="cal-legend-item">
        <span className="cal-legend-key is-fixed" aria-hidden="true" />
        Fixed
      </span>
      <span className="cal-legend-item">
        <span className="cal-legend-key is-flexible" aria-hidden="true" />
        Flexible
      </span>
    </div>
  );
}

/** Month heading, navigation, view switch and New. */
export function CalendarToolbar({ range, viewType, loading, onToday, onPrev, onNext, onView, onNew, subtitle }) {
  const now = new Date();
  const showsToday = range && now >= range.start && now < range.end;

  // The month that most of the range is in.
  const middle = range ? new Date((range.start.getTime() + range.end.getTime()) / 2) : now;
  const heading = viewType === "timeGridDay" && range ? dayTitle.format(range.start) : monthYear.format(middle);

  return (
    <header className="cal-toolbar">
      <div className="cal-heading">
        <h1 className="cal-title display">{heading}</h1>
        {viewType === "timeGridWeek" && subtitle && <span className="cal-subtitle tabular">{subtitle}</span>}
        {loading && <Spinner small label="Loading" />}
      </div>

      <div className="cal-controls">
        <Legend />
        <div className="cal-nav">
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={onPrev}
            aria-label="Previous"
            data-tip="Previous (←)"
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onToday}
            disabled={showsToday}
            data-tip="Today (T)"
          >
            Today
          </button>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onNext} aria-label="Next" data-tip="Next (→)">
            <ChevronRightIcon />
          </button>
        </div>

        <Segmented options={VIEWS} value={viewType} onChange={onView} label="View" size="sm" />

        <button type="button" className="btn btn-primary btn-sm cal-new" onClick={onNew}>
          <PlusIcon />
          <span className="cal-new-label">New task</span>
        </button>
      </div>
    </header>
  );
}

/** Phones: the week around the shown day, one tap to jump. */
export function DayStrip({ date, onPick }) {
  if (!date) return null;
  const now = new Date();
  const sunday = addDays(date, -date.getDay());
  const days = Array.from({ length: 7 }, (_, i) => addDays(sunday, i));

  return (
    <div className="day-strip" role="group" aria-label="Choose a day">
      {days.map((day) => (
        <button
          key={dayKey(day)}
          type="button"
          className={`day-strip-day${isSameDay(day, date) ? " is-selected" : ""}${isSameDay(day, now) ? " is-today" : ""}`}
          aria-pressed={isSameDay(day, date)}
          aria-label={stripDowLong.format(day)}
          onClick={() => onPick(day)}
        >
          <span className="day-strip-dow" aria-hidden="true">
            {stripDow.format(day)}
          </span>
          <span className="day-strip-num tabular" aria-hidden="true">
            {day.getDate()}
          </span>
        </button>
      ))}
    </div>
  );
}
