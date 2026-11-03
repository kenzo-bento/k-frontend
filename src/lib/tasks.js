// What a task is, in words, and the actions every view shares.
import { modify_task } from "../components/services/task";
import { complete_occurrence } from "../components/services/recurring";
import { isOccurrence } from "./items";

export const PRIORITIES = [
  { value: 5, label: "Highest" },
  { value: 4, label: "High" },
  { value: 3, label: "Normal" },
  { value: 2, label: "Low" },
  { value: 1, label: "Lowest" },
];

export function priorityLabel(priority) {
  return PRIORITIES.find((option) => option.value === priority)?.label ?? "Normal";
}

export const CATEGORIES = [
  { value: "work", label: "Work" },
  { value: "personal", label: "Personal" },
];

export function categoryLabel(category) {
  return category === "personal" ? "Personal" : "Work";
}

/** Imported from Google Calendar rather than created in K. */
export function isImported(task) {
  return Boolean(task?.source);
}

export function scheduleLabel(task) {
  if (task.fixed) return isOccurrence(task) ? "Fixed: K. never moves this series" : "Fixed: K. won't move it";
  return isOccurrence(task) ? "Flexible: K. may move single occurrences" : "Flexible: K. may reschedule it";
}

/**
 * Check a task or occurrence off, or undo that. Resolves with the item as
 * it should now appear.
 */
export async function setTaskCompleted(task, completed) {
  if (isOccurrence(task)) {
    await complete_occurrence({ item: task, completed });
    return { ...task, completed };
  }
  const saved = await modify_task({ id: task.id, task: { completed, fixed: task.fixed } });
  return { ...task, ...saved, kind: "task" };
}
