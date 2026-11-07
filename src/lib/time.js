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

// ---------- Date-only values ("YYYY-MM-DD") ----------
// All-day tasks carry calendar dates, not instants. Never pass one to
// ``new Date(key)``: that parses as UTC midnight and lands on the previous
// day west of UTC. These helpers keep them in local time.

/** The local "YYYY-MM-DD" of a Date. */
export function toDateKey(date) {
  return toDateInput(date);
}

/** Local midnight of a "YYYY-MM-DD" key. */
export function fromDateKey(key) {
  const [year, month, day] = String(key).split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** ``key`` shifted by ``days`` calendar days. */
export function addDaysKey(key, days) {
  return toDateKey(addDays(fromDateKey(key), days));
}

/** Whole calendar days from key ``a`` to key ``b`` (negative if b is earlier). */
export function daysBetweenKeys(a, b) {
  // Noon on both sides keeps a DST change from rounding a day away.
  const noon = (key) => {
    const date = fromDateKey(key);
    date.setHours(12);
    return date;
  };
  return Math.round((noon(b) - noon(a)) / 86400000);
}

const shortDateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

/** "Sat, Nov 14" for one day, "Nov 14 – 16" for a range of days. */
export function formatDateKeyRange(startKey, endKey) {
  const start = fromDateKey(startKey);
  if (!endKey || endKey === startKey) return dayFormat.format(start);
  const end = fromDateKey(endKey);
  try {
    return shortDateFormat.formatRange(start, end);
  } catch {
    return `${shortDateFormat.format(start)} – ${shortDateFormat.format(end)}`;
  }
}

/** The next whole hour from now. */
export function nextHour(now = new Date()) {
  const date = new Date(now);
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  return date;
}
