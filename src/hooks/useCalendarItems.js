import { useCallback, useEffect, useState } from "react";
import { get_calendar } from "../components/services/calendar";
import { mergeItems, itemKey } from "../lib/items";
import { usePlanner } from "../state/planner";

/**
 * Tasks and recurring occurrences overlapping ``range`` ({ start, end }).
 *
 * Reloads when the range changes, when a K. request finishes, and on
 * ``reload()``. ``loading`` is only true until the first answer for a
 * range; later reloads replace the list quietly.
 */
export function useCalendarItems(range) {
  const { version } = usePlanner();
  const [items, setItems] = useState([]);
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
      try {
        const data = await get_calendar({ start: new Date(startMs), end: new Date(endMs) });
        if (cancelled) return;
        setItems(data);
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

  const merge = useCallback((changed) => setItems((current) => mergeItems(current, changed)), []);

  const remove = useCallback(
    (item) => setItems((current) => current.filter((other) => itemKey(other) !== itemKey(item))),
    []
  );

  return {
    items,
    setItems,
    loading: rangeKey !== null && loadedKey !== rangeKey,
    error,
    clearError: () => setError(""),
    reload,
    merge,
    remove,
  };
}
