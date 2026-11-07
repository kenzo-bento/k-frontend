import { useState } from "react";
import Dialog from "../ui/Dialog";
import { Segmented, Spinner, Switch } from "../ui/controls";
import { useToast } from "../ui/Toast";
import { add_all_day, delete_all_day, modify_all_day } from "../services/allDay";
import { CheckIcon, GoogleIcon, LockIcon, TrashIcon } from "../icons";
import {
  ALL_DAY_REMINDER_DEFAULT,
  CATEGORIES,
  PRIORITIES,
  allDayReminderSentence,
  isImported,
  setTaskCompleted,
} from "../../lib/tasks";
import { addDaysKey, daysBetweenKeys, formatDateKeyRange } from "../../lib/time";

// <input type="time"> works in "HH:MM"; the API sends and takes "HH:MM:SS".
const toTimeValue = (value) => String(value ?? ALL_DAY_REMINDER_DEFAULT).slice(0, 5);
const toApiTime = (value) => `${value}:00`;

function initialForm(task, draft) {
  const source = task ?? draft ?? {};
  return {
    name: source.name ?? "",
    startDate: source.start_date,
    endDate: source.end_date ?? source.start_date,
    category: source.category ?? "work",
    priority: source.priority ?? 3,
    fixed: source.fixed ?? false,
    reminderEnabled: source.reminder_enabled ?? true,
    reminderTime: toTimeValue(source.reminder_time),
  };
}

function sameForm(a, b) {
  return Object.keys(a).every((key) => String(a[key]) === String(b[key]));
}

function fields(form) {
  return {
    name: form.name.trim(),
    start_date: form.startDate,
    end_date: form.endDate,
    category: form.category,
    priority: Number(form.priority),
    fixed: form.fixed,
    reminder_enabled: form.reminderEnabled,
    reminder_time: toApiTime(form.reminderTime),
  };
}

/**
 * Details of an all-day task, edited in place: complete, change its days or
 * delete it. With no ``task`` but a ``draft`` ({ name?, start_date,
 * end_date? }) it creates one instead (POST /all-day, not the planner).
 *
 * All-day tasks have dates, not times, and never block time on the
 * calendar. Their reminder goes off at a time of day on the first day.
 */
export default function AllDaySheet({ task: initialTask, draft, onClose, onSaved, onDeleted, onCreated }) {
  const toast = useToast();
  const [task, setTask] = useState(initialTask ?? null);
  const isNew = !task;
  const [baseline] = useState(() => initialForm(initialTask, draft));
  const [form, setForm] = useState(baseline);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  const dirty = !sameForm(form, baseline);
  const datesValid = Boolean(form.startDate && form.endDate) && form.endDate >= form.startDate;
  const reminderValid = !form.reminderEnabled || Boolean(form.reminderTime);
  const valid = Boolean(form.name.trim()) && datesValid && reminderValid;
  const busy = isSaving || isCompleting;

  function update(field, value) {
    setForm((current) => {
      const next = { ...current, [field]: value };
      // Moving the first day keeps the length, like a calendar app does.
      if (field === "startDate" && value && current.startDate && current.endDate) {
        const length = Math.max(0, daysBetweenKeys(current.startDate, current.endDate));
        next.endDate = addDaysKey(value, length);
      }
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!valid || (!isNew && !dirty)) return;

    setError("");
    setIsSaving(true);

    try {
      if (isNew) {
        onCreated?.({ ...(await add_all_day({ task: fields(form) })), kind: "all_day" });
        toast.success("All-day task added");
      } else {
        onSaved?.({ ...task, ...(await modify_all_day({ id: task.id, changes: fields(form) })), kind: "all_day" });
        toast.success("Changes saved");
      }
      onClose();
    } catch (err) {
      setError(err.message || "That change couldn't be saved.");
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setError("");
    setIsSaving(true);

    try {
      await delete_all_day({ id: task.id });
      onDeleted?.(task);
      toast.success("All-day task deleted");
      onClose();
    } catch (err) {
      setError(err.message || "The all-day task couldn't be deleted.");
      setIsSaving(false);
    }
  }

  async function handleToggleComplete() {
    setError("");
    setIsCompleting(true);
    try {
      const saved = await setTaskCompleted(task, !task.completed);
      setTask(saved);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message || "That couldn't be updated.");
    } finally {
      setIsCompleting(false);
    }
  }

  const footer = (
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
          {confirmDelete ? "Delete it?" : "Delete"}
        </button>
      )}
      <span className="spacer" />
      {isNew ? (
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          Cancel
        </button>
      ) : (
        dirty && (
          <button type="button" className="btn btn-ghost" onClick={() => setForm(baseline)} disabled={busy}>
            Discard
          </button>
        )
      )}
      <button
        type="submit"
        form="all-day-sheet"
        className="btn btn-primary"
        disabled={busy || !valid || (!isNew && !dirty)}
      >
        {isSaving && <Spinner small />}
        {isNew ? (isSaving ? "Adding…" : "Add all-day task") : isSaving ? "Saving…" : "Save changes"}
      </button>
    </>
  );

  const shownStart = task ? task.start_date : form.startDate;
  const shownEnd = task ? task.end_date : form.endDate;
  const days = datesValid ? daysBetweenKeys(form.startDate, form.endDate) + 1 : null;

  return (
    <Dialog
      variant="sheet"
      title={isNew ? "New all-day task" : task.name}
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
      <form id="all-day-sheet" className={`sheet sheet-${form.category}`} onSubmit={handleSubmit}>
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
              aria-label="Name"
              rows={1}
              autoFocus={isNew}
              data-autofocus={isNew || undefined}
              required
            />
            {shownStart && (
              <p className="sheet-when tabular">
                <span>{formatDateKeyRange(shownStart, shownEnd)}</span>
                <span>All day</span>
                {days > 1 && <span className="sheet-when-dur">{days} days</span>}
              </p>
            )}
            {!isNew && (task.fixed || isImported(task)) && (
              <div className="sheet-tags">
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
          <div className="sheet-field">
            <dt>Days</dt>
            <dd className="sheet-when-inputs">
              <span className="sheet-times">
                <input
                  className="input"
                  type="date"
                  value={form.startDate ?? ""}
                  onChange={(event) => update("startDate", event.target.value)}
                  aria-label="First day"
                  required
                />
                <span className="sheet-dash" aria-hidden="true">
                  to
                </span>
                <input
                  className="input"
                  type="date"
                  value={form.endDate ?? ""}
                  min={form.startDate || undefined}
                  onChange={(event) => update("endDate", event.target.value)}
                  aria-label="Last day"
                  aria-invalid={!datesValid}
                  required
                />
              </span>
              {!datesValid && form.startDate && form.endDate && (
                <p className="field-hint sheet-hint field-error">The last day can't be before the first.</p>
              )}
            </dd>
          </div>

          <div className="sheet-field">
            <dt id="all-day-category">Type</dt>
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
                labelledBy="all-day-category"
              />
            </dd>
          </div>

          <div className="sheet-field">
            <dt>
              <label htmlFor="all-day-priority">Priority</label>
            </dt>
            <dd>
              <select
                id="all-day-priority"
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

          <div className="sheet-field">
            <dt>Schedule</dt>
            <dd>
              <Switch checked={form.fixed} onChange={(value) => update("fixed", value)} describedBy="all-day-fixed-hint">
                {form.fixed ? "Fixed" : "Flexible"}
              </Switch>
              <p id="all-day-fixed-hint" className="field-hint sheet-hint">
                {form.fixed ? "K. won't move it to other days." : "K. may move it to other days."}
              </p>
            </dd>
          </div>

          <div className="sheet-field">
            <dt>Reminder</dt>
            <dd className="sheet-reminder">
              <Switch
                checked={form.reminderEnabled}
                onChange={(value) => update("reminderEnabled", value)}
                describedBy="all-day-reminder-hint"
              >
                {form.reminderEnabled ? "On" : "Off"}
              </Switch>
              {form.reminderEnabled && (
                <span className="sheet-reminder-time">
                  <input
                    className="input"
                    type="time"
                    value={form.reminderTime}
                    onChange={(event) => update("reminderTime", event.target.value)}
                    aria-label="Reminder time"
                    aria-invalid={!reminderValid}
                    required
                  />
                </span>
              )}
              <p id="all-day-reminder-hint" className={`field-hint sheet-hint${reminderValid ? "" : " field-error"}`}>
                {reminderValid
                  ? allDayReminderSentence(
                      form.reminderEnabled,
                      form.reminderTime,
                      form.startDate ? formatDateKeyRange(form.startDate) : "the day"
                    )
                  : "Pick a time for the reminder."}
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
    </Dialog>
  );
}
