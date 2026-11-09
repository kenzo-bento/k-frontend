import { useState } from "react";
import Dialog from "../ui/Dialog";
import { Segmented, Spinner, Switch } from "../ui/controls";
import { useToast } from "../ui/Toast";
import { add_task, delete_task, modify_task } from "../services/task";
import {
  cancel_occurrence,
  delete_series,
  detach_occurrence,
  modify_series,
  move_occurrence,
} from "../services/recurring";
import { CheckIcon, GoogleIcon, LockIcon, RepeatIcon, TrashIcon } from "../icons";
import TaskFeedback from "./TaskFeedback";
import { isOccurrence, wallClock, weekday } from "../../lib/items";
import {
  CATEGORIES,
  PRIORITIES,
  REMINDER_DEFAULT_MINUTES,
  REMINDER_MAX_MINUTES,
  REMINDER_PRESETS,
  reminderSentence,
  scheduleLabel,
  setTaskCompleted,
  isImported,
  validReminderMinutes,
} from "../../lib/tasks";
import { dayHeading, formatDay, formatDuration, formatTimeRange, fromInputs, toDateInput, toTimeInput } from "../../lib/time";

function initialForm(task, range) {
  const start = task ? new Date(task.start_time) : range.start;
  const end = task ? new Date(task.end_time) : range.end;

  return {
    name: task?.name ?? "",
    date: toDateInput(start),
    start: toTimeInput(start),
    end: toTimeInput(end),
    category: task?.category ?? "work",
    priority: task?.priority ?? 3,
    fixed: task?.fixed ?? true,
    reminderEnabled: task?.reminder_enabled ?? true,
    reminderMinutes: task?.reminder_minutes_before ?? REMINDER_DEFAULT_MINUTES,
  };
}

function reminderFields(form) {
  return { reminder_enabled: form.reminderEnabled, reminder_minutes_before: Number(form.reminderMinutes) };
}

function sameForm(a, b) {
  return Object.keys(a).every((key) => String(a[key]) === String(b[key]));
}

/** The form's start and end; an end at or before the start runs past midnight. */
function formTimes(form) {
  const start = fromInputs(form.date, form.start);
  let end = fromInputs(form.date, form.end);
  if (end <= start) end = new Date(end.getTime() + 86400000);
  return { start, end };
}

/**
 * Details of a task, edited in place: complete, reschedule, change or
 * delete it. With no ``task`` but a ``range`` it creates one at exactly that
 * time instead (POST /task, not the planner).
 *
 * When creating, ``onAllDay`` (if given) adds an "All day" switch: turning
 * it on hands the draft ({ name, start_date, end_date, category, priority,
 * fixed }) to the parent, which swaps this sheet for the all-day one.
 *
 * For an occurrence of a recurring task, saving or deleting first asks
 * whether the change is for this event only or the whole series; the parent
 * reloads afterwards (``onChanged``), since a series change moves many
 * occurrences at once.
 */
export default function TaskSheet({ task: initialTask, range, onClose, onSaved, onDeleted, onCreated, onChanged, onAllDay }) {
  const toast = useToast();
  const [task, setTask] = useState(initialTask ?? null);
  const isNew = !task;
  const recurring = isOccurrence(task);
  const [baseline] = useState(() => initialForm(initialTask, range));
  const [form, setForm] = useState(baseline);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // For an occurrence: the action waiting for "this event / all events".
  const [scopeFor, setScopeFor] = useState(null);
  const [error, setError] = useState("");
  // Custom reminder time: shown when the offset isn't one of the presets.
  const [customReminder, setCustomReminder] = useState(
    () => !REMINDER_PRESETS.some((p) => p.value === baseline.reminderMinutes)
  );

  const { start, end } = formTimes(form);
  const dirty = !sameForm(form, baseline);
  const reminderValid = !form.reminderEnabled || validReminderMinutes(Number(form.reminderMinutes));
  const busy = isSaving || isCompleting;

  function update(field, value) {
    setForm((current) => {
      const next = { ...current, [field]: value };

      // Moving the start keeps the duration, like a calendar app does.
      if (field === "start" && value) {
        const old = formTimes(current);
        const newEnd = new Date(fromInputs(current.date, value).getTime() + (old.end - old.start));
        next.end = toTimeInput(newEnd);
      }

      return next;
    });
  }

  async function run(action, message) {
    setError("");
    setIsSaving(true);
    try {
      await action();
      onChanged?.();
      if (message) toast.success(message);
      onClose();
    } catch (err) {
      setError(err.message || "That change couldn't be saved.");
      setIsSaving(false);
      setScopeFor(null);
    }
  }

  // Apply the pending save or delete to this occurrence or the whole series.
  function applyScope(scope) {
    const item = task;
    const onlyTimeChanged =
      form.name.trim() === item.name &&
      form.category === item.category &&
      Number(form.priority) === item.priority &&
      form.fixed === item.fixed &&
      form.reminderEnabled === baseline.reminderEnabled &&
      Number(form.reminderMinutes) === Number(baseline.reminderMinutes);

    if (scopeFor === "delete") {
      return run(
        () => (scope === "one" ? cancel_occurrence({ item }) : delete_series({ id: item.recurring_task_id })),
        scope === "one" ? "Event removed" : "Series ended"
      );
    }

    if (scope === "one") {
      // An occurrence can only differ from its series in time; any other
      // change makes it a one-off task.
      return run(
        () =>
          onlyTimeChanged
            ? move_occurrence({ item, start, end })
            : detach_occurrence({
                item,
                changes: {
                  name: form.name.trim(),
                  start_time: start.toISOString(),
                  end_time: end.toISOString(),
                  category: form.category,
                  priority: Number(form.priority),
                  fixed: form.fixed,
                  ...reminderFields(form),
                },
              }),
        "Changes saved"
      );
    }

    return run(
      () =>
        modify_series({
          id: item.recurring_task_id,
          changes: {
            title: form.name.trim(),
            day_of_week: weekday(start),
            start_time: wallClock(start),
            end_time: wallClock(end),
            category: form.category,
            fixed: form.fixed,
            ...reminderFields(form),
          },
        }),
      "Series updated"
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim() || (!isNew && !dirty) || !reminderValid) return;

    if (recurring) {
      setScopeFor("save");
      return;
    }

    setError("");
    setIsSaving(true);

    const fields = {
      name: form.name.trim(),
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      category: form.category,
      priority: Number(form.priority),
      fixed: form.fixed,
      ...reminderFields(form),
    };

    try {
      if (isNew) {
        onCreated?.({ kind: "task", ...(await add_task({ task: fields })) });
        toast.success("Task added");
      } else {
        onSaved?.({ ...task, ...(await modify_task({ id: task.id, task: fields })), kind: "task" });
        toast.success("Changes saved");
      }
      onClose();
    } catch (err) {
      setError(err.message || "That change couldn't be saved.");
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (recurring) {
      setScopeFor("delete");
      return;
    }

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setError("");
    setIsSaving(true);

    try {
      await delete_task({ id: task.id });
      onDeleted?.(task);
      toast.success("Task deleted");
      onClose();
    } catch (err) {
      setError(err.message || "The task couldn't be deleted.");
      setIsSaving(false);
    }
  }

  async function handleToggleComplete() {
    const completed = !task.completed;
    setError("");
    setIsCompleting(true);
    try {
      const saved = await setTaskCompleted(task, completed);
      setTask(saved);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message || "That couldn't be updated.");
    } finally {
      setIsCompleting(false);
    }
  }

  function discard() {
    setForm(baseline);
  }

  const scopeFooter = (
    <div className="scope" role="group" aria-label={scopeFor === "delete" ? "Delete which events" : "Apply to which events"}>
      <p className="scope-question">
        {scopeFor === "delete" ? "Delete this event, or end the whole series?" : "Change this event, or every event in the series?"}
      </p>
      <div className="scope-actions">
        <button type="button" className="btn btn-ghost" onClick={() => setScopeFor(null)} disabled={isSaving}>
          Back
        </button>
        <span className="spacer" />
        <button type="button" className="btn btn-secondary" onClick={() => applyScope("one")} disabled={isSaving}>
          This event
        </button>
        <button
          type="button"
          className={`btn ${scopeFor === "delete" ? "btn-danger" : "btn-primary"}`}
          onClick={() => applyScope("all")}
          disabled={isSaving}
        >
          {isSaving && <Spinner small />}
          {scopeFor === "delete" ? "End series" : "All events"}
        </button>
      </div>
    </div>
  );

  const footer = scopeFor ? (
    scopeFooter
  ) : (
    <>
      {!isNew && (
        <button
          type="button"
          className={`btn ${confirmDelete ? "btn-danger" : "btn-danger-ghost"}`}
          onClick={handleDelete}
          onBlur={() => setConfirmDelete(false)}
          disabled={busy}
        >
          <TrashIcon />
          {confirmDelete ? "Delete task?" : "Delete"}
        </button>
      )}
      <span className="spacer" />
      {isNew ? (
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          Cancel
        </button>
      ) : (
        dirty && (
          <button type="button" className="btn btn-ghost" onClick={discard} disabled={busy}>
            Discard
          </button>
        )
      )}
      <button
        type="submit"
        form="task-sheet"
        className="btn btn-primary"
        disabled={busy || !form.name.trim() || (!isNew && !dirty) || !reminderValid}
      >
        {isSaving && <Spinner small />}
        {isNew ? (isSaving ? "Adding…" : "Add task") : isSaving ? "Saving…" : "Save changes"}
      </button>
    </>
  );

  const shownStart = task ? new Date(task.start_time) : start;
  const shownEnd = task ? new Date(task.end_time) : end;

  return (
    <Dialog
      variant="sheet"
      title={isNew ? "New task" : task.name}
      hideTitle={!isNew}
      onClose={onClose}
      footer={footer}
      width={520}
      actions={
        !isNew && (
          <button
            type="button"
            className={`btn btn-sm complete-btn${task.completed ? " is-done" : ""}`}
            onClick={handleToggleComplete}
            disabled={busy}
            aria-pressed={task.completed}
          >
            {isCompleting ? <Spinner small /> : <CheckIcon size={13} />}
            {task.completed ? "Completed" : "Mark complete"}
          </button>
        )
      }
    >
      <form id="task-sheet" className={`sheet sheet-${form.category}`} onSubmit={handleSubmit}>
        <div className="sheet-head">
          <span className={`sheet-stripe${form.fixed ? "" : " is-flexible"}`} aria-hidden="true" />
          <div className="sheet-head-main">
            <textarea
              className="sheet-title display"
              value={form.name}
              onChange={(event) => update("name", event.target.value.replace(/\n/g, " "))}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="What is it?"
              aria-label="Task name"
              rows={1}
              autoFocus={isNew}
              data-autofocus={isNew || undefined}
              required
            />
            <p className="sheet-when tabular">
              <span>{dayHeading(shownStart)}, {formatDay(shownStart)}</span>
              <span>{formatTimeRange(shownStart, shownEnd)}</span>
              <span className="sheet-when-dur">{formatDuration(shownStart, shownEnd)}</span>
            </p>
            {!isNew && (recurring || isImported(task) || task.fixed) && (
              <div className="sheet-tags">
                {recurring && (
                  <span className="badge">
                    <RepeatIcon size={12} />
                    {task.moved ? "Weekly, moved this week" : "Repeats weekly"}
                  </span>
                )}
                {task.fixed && (
                  <span className="badge">
                    <LockIcon size={12} />
                    Fixed
                  </span>
                )}
                {isImported(task) && (
                  <span className="badge">
                    <GoogleIcon size={12} />
                    From Google Calendar
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <dl className="sheet-fields">
          {isNew && onAllDay && (
            <div className="sheet-field">
              <dt>All day</dt>
              <dd>
                <Switch
                  checked={false}
                  onChange={(value) =>
                    value &&
                    onAllDay({
                      name: form.name.trim(),
                      start_date: form.date,
                      end_date: form.date,
                      category: form.category,
                      priority: Number(form.priority),
                      fixed: form.fixed,
                    })
                  }
                  describedBy="sheet-all-day-hint"
                >
                  Off
                </Switch>
                <p id="sheet-all-day-hint" className="field-hint sheet-hint">
                  For the whole day, without a time. It won't take up time on your calendar.
                </p>
              </dd>
            </div>
          )}

          <div className="sheet-field">
            <dt>When</dt>
            <dd className="sheet-when-inputs">
              <input
                className="input"
                type="date"
                value={form.date}
                onChange={(event) => update("date", event.target.value)}
                aria-label="Date"
                required
              />
              <span className="sheet-times">
                <input
                  className="input"
                  type="time"
                  value={form.start}
                  onChange={(event) => update("start", event.target.value)}
                  aria-label="Start time"
                  required
                />
                <span className="sheet-dash" aria-hidden="true">
                  to
                </span>
                <input
                  className="input"
                  type="time"
                  value={form.end}
                  onChange={(event) => update("end", event.target.value)}
                  aria-label="End time"
                  required
                />
              </span>
            </dd>
          </div>

          <div className="sheet-field">
            <dt id="sheet-category">Type</dt>
            <dd>
              <Segmented
                options={CATEGORIES.map((option) => ({
                  value: option.value,
                  label: (
                    <>
                      <span className={`swatch swatch-${option.value}`} aria-hidden="true" />
                      {option.label}
                    </>
                  ),
                }))}
                value={form.category}
                onChange={(value) => update("category", value)}
                labelledBy="sheet-category"
              />
            </dd>
          </div>

          {!recurring && (
            <div className="sheet-field">
              <dt>
                <label htmlFor="sheet-priority">Priority</label>
              </dt>
              <dd>
                <select
                  id="sheet-priority"
                  className="select sheet-select"
                  value={form.priority}
                  onChange={(event) => update("priority", Number(event.target.value))}
                >
                  {PRIORITIES.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
          )}

          <div className="sheet-field">
            <dt>Schedule</dt>
            <dd>
              <Switch checked={form.fixed} onChange={(value) => update("fixed", value)} describedBy="sheet-fixed-hint">
                {form.fixed ? "Fixed" : "Flexible"}
              </Switch>
              <p id="sheet-fixed-hint" className="field-hint sheet-hint">
                {scheduleLabel({ ...task, fixed: form.fixed }).split(": ")[1]}.
              </p>
            </dd>
          </div>

          <div className="sheet-field">
            <dt>Reminder</dt>
            <dd className="sheet-reminder">
              <Switch
                checked={form.reminderEnabled}
                onChange={(value) => update("reminderEnabled", value)}
                describedBy="sheet-reminder-hint"
              >
                {form.reminderEnabled ? "On" : "Off"}
              </Switch>
              {form.reminderEnabled && (
                <span className="sheet-reminder-time">
                  <select
                    className="select sheet-select"
                    aria-label="When to remind you"
                    value={customReminder ? "custom" : String(form.reminderMinutes)}
                    onChange={(event) => {
                      if (event.target.value === "custom") {
                        setCustomReminder(true);
                        return;
                      }
                      setCustomReminder(false);
                      update("reminderMinutes", Number(event.target.value));
                    }}
                  >
                    {REMINDER_PRESETS.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                    <option value="custom">Custom…</option>
                  </select>
                  {customReminder && (
                    <span className="sheet-reminder-custom">
                      <input
                        className="input tabular"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={REMINDER_MAX_MINUTES}
                        step={1}
                        value={form.reminderMinutes}
                        onChange={(event) =>
                          update("reminderMinutes", event.target.value === "" ? "" : Number(event.target.value))
                        }
                        aria-label="Minutes before"
                        aria-invalid={!reminderValid}
                      />
                      <span aria-hidden="true">min before</span>
                    </span>
                  )}
                </span>
              )}
              <p id="sheet-reminder-hint" className={`field-hint sheet-hint${reminderValid ? "" : " field-error"}`}>
                {reminderValid
                  ? reminderSentence(form.reminderEnabled, Number(form.reminderMinutes))
                  : `Enter 0 to ${REMINDER_MAX_MINUTES} minutes (up to a week).`}
              </p>
            </dd>
          </div>
        </dl>

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}
      </form>

      {!isNew && (task.completed || new Date(task.end_time) < new Date()) && <TaskFeedback item={task} />}
    </Dialog>
  );
}
