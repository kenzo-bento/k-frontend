import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { create_task } from "../components/services/task";
import { itemKey } from "../lib/items";

const PlannerContext = createContext(null);

// How long items K. just planned stay highlighted.
const RECENT_MS = 8000;

/**
 * Telling K. something, from any page. One request runs at a time.
 *
 * K. may answer a request with a question instead of a plan
 * (``clarification``); ``answer(text)`` sends the reply, with the original
 * request and the question, and K. plans from both. It never asks twice.
 *
 * ``version`` goes up whenever a request finishes with a plan or an error
 * (the run may have finished on the server after the connection dropped),
 * so anything showing the schedule reloads. A question saves nothing.
 */
export function PlannerProvider({ children }) {
  // { prompt, stage, summary } while K. is working; ``summary`` is what K.
  // understood, once it says.
  const [run, setRun] = useState(null);
  // { prompt, items, series, allDay } for the last finished request.
  const [result, setResult] = useState(null);
  // { prompt, message } for the last failed request.
  const [error, setError] = useState(null);
  // { prompt, kind, question, options, allow_free_text, original_prompt }
  // while K. waits for an answer.
  const [clarification, setClarification] = useState(null);
  const [version, setVersion] = useState(0);
  const [recentKeys, setRecentKeys] = useState(() => new Set());
  const busy = useRef(false);
  const recentTimer = useRef(null);

  useEffect(() => () => clearTimeout(recentTimer.current), []);

  // ``prompt`` is what the user asked for, shown while K. works and with
  // the result; ``input`` and ``followUp`` are what's sent.
  const send = useCallback(async ({ prompt, input, followUp }) => {
    if (busy.current) return false;
    busy.current = true;

    setRun({ prompt, stage: null, summary: null });
    setResult(null);
    setError(null);
    setClarification(null);

    let saved = true;
    try {
      const outcome = await create_task({
        input,
        followUp,
        onStatus: (stage) => setRun((current) => current && { ...current, stage }),
        onUnderstood: (summary) => setRun((current) => current && { ...current, summary }),
      });
      if (outcome.clarification) {
        saved = false;
        setClarification({ prompt, ...outcome.clarification });
        return true;
      }
      const { items, series, allDay } = outcome;
      setResult({ prompt, items, series, allDay });
      setRecentKeys(new Set([...items, ...allDay].map(itemKey)));
      clearTimeout(recentTimer.current);
      recentTimer.current = setTimeout(() => setRecentKeys(new Set()), RECENT_MS);
    } catch (err) {
      setError({ prompt, message: err.message || "K. couldn't plan that." });
    } finally {
      busy.current = false;
      setRun(null);
      if (saved) setVersion((n) => n + 1);
    }
    return true;
  }, []);

  const submit = useCallback((prompt) => send({ prompt, input: prompt }), [send]);

  const answer = useCallback(
    (text) => {
      const reply = text.trim();
      if (!clarification || !reply) return Promise.resolve(false);
      const original = clarification.original_prompt || clarification.prompt;
      return send({
        prompt: original,
        input: reply,
        followUp: { original_prompt: original, question: clarification.question, answer: reply },
      });
    },
    [clarification, send]
  );

  const dismiss = useCallback(() => {
    setResult(null);
    setError(null);
    setClarification(null);
  }, []);

  const value = useMemo(
    () => ({ run, result, error, clarification, version, recentKeys, submit, answer, dismiss }),
    [run, result, error, clarification, version, recentKeys, submit, answer, dismiss]
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlanner() {
  return useContext(PlannerContext);
}
