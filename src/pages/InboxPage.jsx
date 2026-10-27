import { useState, useEffect } from "react";
import TaskInput from "../components/TaskInput";
import TaskList from "../components/TaskList";
import { get_tasks_next_week, create_task } from "../components/services/task";
import "../App.css";

export default function InboxPage({ token }) {
  const [isLoading, setIsLoading] = useState(false);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
  async function loadTasks() {
    if (!token) {
      setTasksLoading(false);
      return;
    }

    try {
      setTasksLoading(true);
      setError("");

      const data = await get_tasks_next_week(token);
      setTasks(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setTasksLoading(false);
    }
  }

  loadTasks();
}, [token]);

  async function handlePromptSubmit(prompt) {
  try {
    setIsLoading(true);
    setError("");

    const newTasks = await create_task({
      input: prompt,
      token,
    });

    setTasks((currentTasks) => [...currentTasks, ...newTasks]);
  } catch (err) {
    setError(err.message);
  } finally {
    setIsLoading(false);
  }
}

  function handleToggleTask(taskId) {
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId
          ? { ...task, completed: !task.completed }
          : task
      )
    );
  }

  return (
    <main className="inbox-page">
      <TaskInput
        onSubmitPrompt={handlePromptSubmit}
        isLoading={isLoading}
      />

      <TaskList
        tasks={tasks}
        onToggleTask={handleToggleTask}
      />
    </main>
  );
}