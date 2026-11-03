import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { create_task } from "../components/services/task";
import { itemKey } from "../lib/items";

const PlannerContext = createContext(null);

// How long items K. just planned stay highlighted.
const RECENT_MS = 8000;

/**
 * Telling K. something, from any page. One request runs at a time.
 *
 * ``version`` goes up whenever a request finishes, successful or not (the
 * run may have finished on the server after the connection dropped), so
 * anything showing the schedule reloads.
 */
export function PlannerProvider({ children }) {
  // { prompt, stage } while K. is working.
  const [run, setRun] = useState(null);
  // { prompt, items, series } for the last finished request.
  const [result, setResult] = useState(null);
  // { prompt, message } for the last failed request.
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const [recentKeys, setRecentKeys] = useState(() => new Set());
  const busy = useRef(false);
  const recentTimer = useRef(null);

  useEffect(() => () => clearTimeout(recentTimer.current), []);

  const submit = useCallback(async (prompt) => {
    if (busy.current) return false;
    busy.current = true;

    setRun({ prompt, stage: null });
    setResult(null);
    setError(null);

    try {
      const { items, series } = await create_task({
        input: prompt,
        onStatus: (stage) => setRun((current) => current && { ...current, stage }),
      });
      setResult({ prompt, items, series });
      setRecentKeys(new Set(items.map(itemKey)));
      clearTimeout(recentTimer.current);
      recentTimer.current = setTimeout(() => setRecentKeys(new Set()), RECENT_MS);
    } catch (err) {
      setError({ prompt, message: err.message || "K. couldn't plan that." });
    } finally {
      busy.current = false;
      setRun(null);
      setVersion((n) => n + 1);
    }
    return true;
  }, []);

  const dismiss = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  const value = useMemo(
    () => ({ run, result, error, version, recentKeys, submit, dismiss }),
    [run, result, error, version, recentKeys, submit, dismiss]
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlanner() {
  return useContext(PlannerContext);
}
