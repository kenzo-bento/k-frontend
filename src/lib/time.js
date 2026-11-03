// Formatting and conversion helpers. Task times arrive from the API as UTC
// ISO strings with an offset; everything shown to the user is local time.

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric",
});

const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "long" });

export function formatTime(date) {
  return timeFormat.format(date);
}

/** "9:00 – 10:30 AM", collapsing the shared AM/PM where the locale allows. */
export function formatTimeRange(start, end) {
  if (!end) return timeFormat.format(start);
  try {
    return timeFormat.formatRange(start, end);
  } catch {
    return `${timeFormat.format(start)} – ${timeFormat.format(end)}`;
  }
}

/** "1h 30m", "45m". */
export function formatDuration(start, end) {
  const minutes = Math.round((end - start) / 60000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/** A sortable local-day key, e.g. "2026-11-02". */
export function dayKey(date) {
  return toDateInput(date);
}

export function startOfDay(date = new Date()) {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
}

export function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function isSameDay(a, b) {
  return dayKey(a) === dayKey(b);
}

const longDateFormat = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

/** "Tuesday, November 3". */
export function formatLongDate(date) {
  return longDateFormat.format(date);
}

const hourOnlyFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric" });

/** "9 AM". */
export function formatHour(date) {
  return hourOnlyFormat.format(date);
}

/** Minutes since midnight for an "HH:MM" or "HH:MM:SS" string. */
export function clockMinutes(value) {
  const [hours, minutes] = String(value).split(":").map(Number);
  return hours * 60 + (minutes || 0);
}

/** "7:00 AM" for an "HH:MM" string. */
export function formatClock(value) {
  const minutes = clockMinutes(value);
  const date = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
  return timeFormat.format(date);
}

/** Heading for a day in a list: "Today", "Tomorrow" or the weekday. */
export function dayHeading(date, now = new Date()) {
  const days = Math.round((startOfDay(date) - startOfDay(now)) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return weekdayFormat.format(date);
}

export function formatDay(date) {
  return dayFormat.format(date);
}

const pad = (n) => String(n).padStart(2, "0");

/** Value for <input type="date"> in local time. */
export function toDateInput(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Value for <input type="time"> in local time. */
export function toTimeInput(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A local Date from date and time input values. */
export function fromInputs(dateValue, timeValue) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const [hours, minutes] = timeValue.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

/** The next whole hour from now. */
export function nextHour(now = new Date()) {
  const date = new Date(now);
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  return date;
}
