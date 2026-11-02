import { useState, useEffect } from "react";
import TaskInput from "../components/TaskInput";
import TaskList from "../components/TaskList";
import TaskEditor from "../components/TaskEditor";
import PageHeader from "../components/PageHeader";
import { CloseIcon, SparkleIcon } from "../components/icons";
import { get_tasks_next_week, create_task, modify_task } from "../components/services/task";

export default function InboxPage({ token }) {
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [pendingPrompt, setPendingPrompt] = useState(null);
  const [recent, setRecent] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function loadTasks() {
      try {
        setTasksLoading(true);
        setError("");
        const data = await get_tasks_next_week(token);
        if (!cancelled) setTasks(Array.isArray(data) ? data : []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setTasksLoading(false);
      }
    }

    loadTasks();

    return () => {
      cancelled = true;
    };
  }, [token]);

  function mergeTasks(changed) {
    setTasks((current) => {
      const byId = new Map(current.map((task) => [task.id, task]));
      changed.forEach((task) => byId.set(task.id, task));
      return [...byId.values()];
    });
  }

  async function handlePromptSubmit(prompt) {
    setPendingPrompt(prompt);
    setRecent(null);
    setError("");

    try {
      const changed = await create_task({ input: prompt, token });
      const list = Array.isArray(changed) ? changed : [];
      mergeTasks(list);
      setRecent({ prompt, count: list.length });
    } catch (err) {
      setError(err.message);
    } finally {
      setPendingPrompt(null);
    }
  }

  async function handleToggleTask(task) {
    const completed = !task.completed;
    mergeTasks([{ ...task, completed }]);

    try {
      await modify_task({ id: task.id, token, task: { completed, fixed: task.fixed } });
    } catch (err) {
      mergeTasks([task]);
      setError(err.message);
    }
  }

  const open = tasks.filter((task) => !task.completed).length;

  return (
    <main className="page">
      <PageHeader
        title="Inbox"
        meta={
          tasksLoading
            ? "Next 7 days"
            : `Next 7 days · ${open} open ${open === 1 ? "task" : "tasks"}`
        }
      />

      <div className="page-body page-body-narrow">
        <TaskInput onSubmitPrompt={handlePromptSubmit} isLoading={pendingPrompt !== null} />

        {pendingPrompt && (
          <div className="planning" role="status">
            <span className="spinner" />
            <span>
              Planning <span className="planning-prompt">“{pendingPrompt}”</span>
            </span>
          </div>
        )}

        {recent && (
          <div className="notice notice-success" role="status">
            <SparkleIcon />
            <span>
              {recent.count === 0
                ? "K. didn't need to change anything for that."
                : `K. planned ${recent.count} ${recent.count === 1 ? "task" : "tasks"}.`}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              onClick={() => setRecent(null)}
              aria-label="Dismiss"
            >
              <CloseIcon />
            </button>
          </div>
        )}

        {error && (
          <div className="notice notice-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              onClick={() => setError("")}
              aria-label="Dismiss"
            >
              <CloseIcon />
            </button>
          </div>
        )}

        <TaskList
          tasks={tasks}
          isLoading={tasksLoading}
          onToggleTask={handleToggleTask}
          onOpenTask={setEditing}
        />
      </div>

      {editing && (
        <TaskEditor
          task={editing}
          token={token}
          onClose={() => setEditing(null)}
          onSaved={(saved) => mergeTasks([saved])}
          onDeleted={(id) => setTasks((current) => current.filter((task) => task.id !== id))}
        />
      )}
    </main>
  );
}
