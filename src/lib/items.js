// Calendar items are one-off tasks (kind "task", with an id) or occurrences
// of a recurring task (kind "occurrence", identified by their series and date).

export function itemKey(item) {
  return item.kind === "occurrence"
    ? `occurrence-${item.recurring_task_id}-${item.occurrence_date}`
    : `task-${item.id}`;
}

export function isOccurrence(item) {
  return item?.kind === "occurrence";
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
