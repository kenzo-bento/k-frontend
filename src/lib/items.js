// Calendar items are one-off tasks (kind "task", with an id), occurrences
// of a recurring task (kind "occurrence", identified by their series and
// date), or all-day tasks (kind "all_day", with an id and inclusive
// start_date/end_date keys instead of times). All-day tasks are kept in
// their own list: everything that works on timed items assumes start_time.

export function itemKey(item) {
  if (item.kind === "occurrence") return `occurrence-${item.recurring_task_id}-${item.occurrence_date}`;
  if (item.kind === "all_day") return `all_day-${item.id}`;
  return `task-${item.id}`;
}

export function isOccurrence(item) {
  return item?.kind === "occurrence";
}

export function isAllDay(item) {
  return item?.kind === "all_day";
}

/** Whether an all-day item covers the local day ``dayKey`` ("YYYY-MM-DD"). */
export function coversDay(item, dayKey) {
  // Date keys sort as strings.
  return item.start_date <= dayKey && dayKey <= item.end_date;
}

// "HH:MM:SS" wall-clock time of a Date, for series times.
export function wallClock(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

// Python's weekday numbering, which series use: 0 is Monday.
export function weekday(date) {
  return (date.getDay() + 6) % 7;
}

/** Merge changed items into a list, keyed by itemKey. */
export function mergeItems(current, changed) {
  const byKey = new Map(current.map((item) => [itemKey(item), item]));
  changed.forEach((item) => byKey.set(itemKey(item), item));
  return [...byKey.values()];
}
