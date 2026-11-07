import { useCallback, useEffect, useState } from "react";
import { get_calendar } from "../components/services/calendar";
import { get_all_day } from "../components/services/allDay";
import { isAllDay, itemKey, mergeItems } from "../lib/items";
import { addDays, toDateKey } from "../lib/time";
import { usePlanner } from "../state/planner";

/**
 * Tasks and recurring occurrences overlapping ``range`` ({ start, end }),
 * and, separately, the all-day tasks on its days.
 *
 * ``items`` only ever holds timed items; ``allDay`` holds all-day tasks.
 * ``merge`` and ``remove`` take either kind and update the right list.
 *
 * Reloads when the range changes, when a K. request finishes, and on
 * ``reload()``. ``loading`` is only true until the first answer for a
 * range; later reloads replace the lists quietly.
 */
export function useCalendarItems(range) {
  const { version } = usePlanner();
  const [items, setItems] = useState([]);
  const [allDay, setAllDay] = useState([]);
  const [loadedKey, setLoadedKey] = useState(null);
  const [error, setError] = useState("");
  const [token, setToken] = useState(0);

  const startMs = range?.start?.getTime();
  const endMs = range?.end?.getTime();
  const rangeKey = startMs != null && endMs != null ? `${startMs}-${endMs}` : null;

  useEffect(() => {
    if (rangeKey === null) return;
    let cancelled = false;

    async function load() {
      const start = new Date(startMs);
      const end = new Date(endMs);
      try {
        const [timed, days] = await Promise.all([
          get_calendar({ start, end }),
          // The range end is exclusive; /all-day takes inclusive days. A
          // failure here leaves the timed schedule usable.
          get_all_day({ start: toDateKey(start), end: toDateKey(addDays(end, -1)) }).catch((err) => {
            console.warn("All-day tasks couldn't be loaded", err);
            return [];
          }),
        ]);
        if (cancelled) return;
        setItems(timed);
        setAllDay(days);
        setError("");
        setLoadedKey(rangeKey);
      } catch (err) {
        if (cancelled) return;
        setError(err.message || "Your schedule couldn't be loaded.");
        setLoadedKey(rangeKey);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [rangeKey, startMs, endMs, version, token]);

  const reload = useCallback(() => setToken((n) => n + 1), []);

  const merge = useCallback((changed) => {
    const days = changed.filter(isAllDay);
    const timed = changed.filter((item) => !isAllDay(item));
    if (timed.length) setItems((current) => mergeItems(current, timed));
    if (days.length) setAllDay((current) => mergeItems(current, days));
  }, []);

  const remove = useCallback((item) => {
    const drop = (current) => current.filter((other) => itemKey(other) !== itemKey(item));
    if (isAllDay(item)) setAllDay(drop);
    else setItems(drop);
  }, []);

  return {
    items,
    allDay,
    setItems,
    loading: rangeKey !== null && loadedKey !== rangeKey,
    error,
    clearError: () => setError(""),
    reload,
    merge,
    remove,
  };
}
