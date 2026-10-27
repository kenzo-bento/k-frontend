
import TaskItem from "./TaskItem";

function TaskList({ tasks, onToggleTask }) {
  if (tasks.length === 0) {
    return (
      <div className="task-list-empty">
        Your tasks will show up here.
      </div>
    );
  }

  return (
    <section className="task-list">
      <div className="task-list-header">
        <h2>Tasks</h2>
        <span>{tasks.length} {tasks.length === 1 ? "task" : "tasks"}</span>
      </div>

      <div className="task-list-items">
        {tasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            onToggle={onToggleTask}
          />
        ))}
      </div>
    </section>
  );
}

export default TaskList;
