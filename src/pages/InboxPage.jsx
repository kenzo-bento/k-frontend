import { useState } from "react";
import Composer from "../components/composer/Composer";
import { PlanningStatus, PlanQuestion, PlanResult } from "../components/composer/PlanFeedback";
import Agenda from "../components/tasks/Agenda";
import DayTimeline from "../components/tasks/DayTimeline";
import TaskSheet from "../components/tasks/TaskSheet";
import AllDaySheet from "../components/tasks/AllDaySheet";
import { useToast } from "../components/ui/Toast";
import { useCalendarItems } from "../hooks/useCalendarItems";
import { usePlanner } from "../state/planner";
import { useSession } from "../state/session";
import { isAllDay, itemKey } from "../lib/items";
import { setTaskCompleted } from "../lib/tasks";
import { addDays, formatLongDate, formatTime, isSameDay, startOfDay } from "../lib/time";

// Today from midnight, so this morning's tasks can still be checked off,
// through the next six days.
function weekFromToday() {
  const start = startOfDay();
  return { start, end: addDays(start, 7) };
}

/** One line under the date: what's next today, or how today went. */
function todaySummary(items, now) {
  const today = items
    .filter((item) => isSameDay(new Date(item.start_time), now))
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  if (today.length === 0) return "Nothing on your plan today.";

  const current = today.find(
    (item) => !item.completed && new Date(item.start_time) <= now && new Date(item.end_time) > now
  );
  if (current) return `Now: ${current.name}, until ${formatTime(new Date(current.end_time))}.`;

  const next = today.find((item) => !item.completed && new Date(item.start_time) > now);
  if (next) return `Next up: ${next.name} at ${formatTime(new Date(next.start_time))}.`;

  const open = today.filter((item) => !item.completed).length;
  if (open === 0) return `All ${today.length} done for today.`;
  return `${open} still open from today.`;
}

export default function InboxPage({ composerRef }) {
  const toast = useToast();
  const planner = usePlanner();
  const { profile, navigate } = useSession();
  const [range] = useState(weekFromToday);
  const { items, allDay, loading, error, merge, remove, reload } = useCalendarItems(range);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(null);
  const [pending, setPending] = useState(() => new Set());

  // While K. waits for an answer, what's typed is the answer.
  async function handleSubmit(prompt) {
    setDraft("");
    if (planner.clarification) await planner.answer(prompt);
    else await planner.submit(prompt);
  }

  async function handleToggle(task) {
    const key = itemKey(task);
    const completed = !task.completed;
    // Show it straight away; put it back if the server says no.
    merge([{ ...task, completed }]);
    setPending((current) => new Set(current).add(key));
    try {
      merge([await setTaskCompleted(task, completed)]);
    } catch (err) {
      merge([task]);
      toast.error(err.message || "That couldn't be updated.");
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  }

  const now = new Date();
  const showFeedback = !planner.run && (planner.result || planner.error);
  const asking = !planner.run && Boolean(planner.clarification);

  return (
    <main className="page inbox">
      <div className="inbox-main">
        <header className="inbox-head">
          <h1 className="inbox-date display">{formatLongDate(now)}</h1>
          <p className="inbox-summary">{loading ? " " : todaySummary(items, now)}</p>
        </header>

        <Composer
          ref={composerRef}
          value={draft}
          onChange={setDraft}
          onSubmit={handleSubmit}
          busy={Boolean(planner.run)}
          answering={asking}
          showExamples={!showFeedback}
        />

        {planner.run && <PlanningStatus run={planner.run} />}
        {asking && (
          <PlanQuestion
            clarification={planner.clarification}
            onAnswer={planner.answer}
            onDismiss={planner.dismiss}
          />
        )}
        {showFeedback && (
          <PlanResult
            result={planner.result}
            error={planner.error}
            onDismiss={planner.dismiss}
            onEdit={(prompt) => {
              planner.dismiss();
              setDraft(prompt);
              composerRef.current?.focus();
            }}
            onOpenItem={setOpen}
            onViewCalendar={() => navigate("calendar")}
          />
        )}

        {error && (
          <div className="notice notice-error inbox-error" role="alert">
            <span className="notice-text">{error}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={reload}>
              Try again
            </button>
          </div>
        )}

        <Agenda
          tasks={items}
          allDay={allDay}
          from={range.start}
          loading={loading}
          onToggle={handleToggle}
          onOpen={setOpen}
          recentKeys={planner.recentKeys}
          pendingKeys={pending}
        />
      </div>

      <aside className="inbox-side" aria-label="Today at a glance">
        {!loading && <DayTimeline tasks={items} profile={profile} onOpen={setOpen} recentKeys={planner.recentKeys} />}
      </aside>

      {open &&
        (isAllDay(open) ? (
          <AllDaySheet
            task={open}
            onClose={() => setOpen(null)}
            onSaved={(saved) => merge([saved])}
            onDeleted={remove}
          />
        ) : (
          <TaskSheet
            task={open}
            onClose={() => setOpen(null)}
            onSaved={(saved) => merge([saved])}
            onDeleted={remove}
            onChanged={reload}
          />
        ))}
    </main>
  );
}
