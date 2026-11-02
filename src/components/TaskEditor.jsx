import { useState } from "react";
import Modal from "./Modal";
import { add_task, delete_task, modify_task } from "./services/task";
import { fromInputs, toDateInput, toTimeInput } from "../lib/time";

const PRIORITIES = [
  { value: 5, label: "Highest" },
  { value: 4, label: "High" },
  { value: 3, label: "Normal" },
  { value: 2, label: "Low" },
  { value: 1, label: "Lowest" },
];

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
  };
}

/**
 * Edit, reschedule or delete a task. With no ``task`` but a ``range`` it
 * creates one at exactly that time instead (POST /task, not the planner).
 */
export default function TaskEditor({ task, range, token, onClose, onSaved, onDeleted, onCreated }) {
  const isNew = !task;
  const [form, setForm] = useState(() => initialForm(task, range));
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  const start = fromInputs(form.date, form.start);
  let end = fromInputs(form.date, form.end);
  // An end at or before the start means the task runs past midnight.
  if (end <= start) end = new Date(end.getTime() + 86400000);

  function update(field, value) {
    setForm((current) => {
      const next = { ...current, [field]: value };

      // Moving the start keeps the duration, like a calendar app does.
      if (field === "start" && value) {
        const oldStart = fromInputs(current.date, current.start);
        let oldEnd = fromInputs(current.date, current.end);
        if (oldEnd <= oldStart) oldEnd = new Date(oldEnd.getTime() + 86400000);
        const newEnd = new Date(fromInputs(current.date, value).getTime() + (oldEnd - oldStart));
        next.end = toTimeInput(newEnd);
      }

      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim()) return;

    setError("");
    setIsSaving(true);

    const fields = {
      name: form.name.trim(),
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      category: form.category,
      priority: Number(form.priority),
      fixed: form.fixed,
    };

    try {
      if (isNew) {
        onCreated?.(await add_task({ task: fields, token }));
      } else {
        onSaved?.(await modify_task({ id: task.id, token, task: fields }));
      }
      onClose();
    } catch (err) {
      setError(err.message || "Something went wrong.");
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
      await delete_task({ id: task.id, token });
      onDeleted?.(task.id);
      onClose();
    } catch (err) {
      setError(err.message || "Could not delete the task.");
      setIsSaving(false);
    }
  }

  const footer = (
    <>
      {!isNew && (
        <button
          type="button"
          className={`btn ${confirmDelete ? "btn-danger" : "btn-ghost"}`}
          onClick={handleDelete}
          onBlur={() => setConfirmDelete(false)}
          disabled={isSaving}
        >
          {confirmDelete ? "Click again to delete" : "Delete"}
        </button>
      )}
      <span className="modal-footer-spacer" />
      <button type="button" className="btn btn-ghost" onClick={onClose} disabled={isSaving}>
        Cancel
      </button>
      <button
        type="submit"
        form="task-editor"
        className="btn btn-primary"
        disabled={isSaving || !form.name.trim()}
      >
        {isSaving && <span className="spinner" />}
        {isNew ? (isSaving ? "Adding…" : "Add task") : isSaving ? "Saving…" : "Save"}
      </button>
    </>
  );

  return (
    <Modal title={isNew ? "New task" : "Edit task"} onClose={onClose} footer={footer} width={560}>
      <form id="task-editor" className="editor" onSubmit={handleSubmit}>
        <input
          className="editor-title"
          value={form.name}
          onChange={(event) => update("name", event.target.value)}
          placeholder="Task name"
          aria-label="Task name"
          autoFocus
          required
        />

        <div className="editor-grid">
          <span className="editor-key">When</span>
          <div className="editor-when">
            <input
              className="input"
              type="date"
              value={form.date}
              onChange={(event) => update("date", event.target.value)}
              aria-label="Date"
              required
            />
            <input
              className="input"
              type="time"
              value={form.start}
              onChange={(event) => update("start", event.target.value)}
              aria-label="Start time"
              required
            />
            <span className="editor-dash">–</span>
            <input
              className="input"
              type="time"
              value={form.end}
              onChange={(event) => update("end", event.target.value)}
              aria-label="End time"
              required
            />
          </div>

          <span className="editor-key">Type</span>
          <div className="segmented" role="group" aria-label="Category">
            {["work", "personal"].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={form.category === value}
                onClick={() => update("category", value)}
              >
                {value === "work" ? "Work" : "Personal"}
              </button>
            ))}
          </div>

          <label className="editor-key" htmlFor="editor-priority">
            Priority
          </label>
          <select
            id="editor-priority"
            className="select editor-priority"
            value={form.priority}
            onChange={(event) => update("priority", Number(event.target.value))}
          >
            {PRIORITIES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <span className="editor-key">Schedule</span>
          <label className="switch">
            <input
              type="checkbox"
              checked={form.fixed}
              onChange={(event) => update("fixed", event.target.checked)}
            />
            <span className="switch-track" />
            {form.fixed ? "Fixed — K. won't move it" : "Flexible — K. may reschedule it"}
          </label>
        </div>

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
