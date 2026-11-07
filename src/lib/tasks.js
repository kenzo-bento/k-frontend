// What a task is, in words, and the actions every view shares.
import { modify_task } from "../components/services/task";
import { complete_occurrence } from "../components/services/recurring";
import { complete_all_day } from "../components/services/allDay";
import { isAllDay, isOccurrence } from "./items";
import { formatClock } from "./time";

export const PRIORITIES = [
  { value: 5, label: "Highest" },
  { value: 4, label: "High" },
  { value: 3, label: "Normal" },
  { value: 2, label: "Low" },
  { value: 1, label: "Lowest" },
];

// Reminders: 15 minutes before by default (the backend's default too).
export const REMINDER_DEFAULT_MINUTES = 15;
export const REMINDER_MAX_MINUTES = 10080; // a week
export const REMINDER_PRESETS = [
  { value: 5, label: "5 minutes before" },
  { value: 15, label: "15 minutes before" },
  { value: 30, label: "30 minutes before" },
  { value: 60, label: "1 hour before" },
  { value: 1440, label: "1 day before" },
];

/** "15 minutes before", "1 hour 30 minutes before", "When it starts", "No reminder". */
export function reminderLabel(enabled, minutes) {
  if (!enabled) return "No reminder";
  if (minutes === 0) return "When it starts";
  const preset = REMINDER_PRESETS.find((p) => p.value === minutes);
  if (preset) return preset.label;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts = [];
  if (days) parts.push(`${days} day${days === 1 ? "" : "s"}`);
  if (hours) parts.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  if (mins) parts.push(`${mins} minute${mins === 1 ? "" : "s"}`);
  return `${parts.join(" ")} before`;
}

/** The sheet's hint: "Reminds you 15 minutes before it starts." */
export function reminderSentence(enabled, minutes) {
  if (!enabled) return "No reminder for this task.";
  if (minutes === 0) return "Reminds you when it starts.";
  return `Reminds you ${reminderLabel(true, minutes)} it starts.`;
}

export function validReminderMinutes(minutes) {
  return Number.isInteger(minutes) && minutes >= 0 && minutes <= REMINDER_MAX_MINUTES;
}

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

// All-day reminders go off at a time on the day (the backend's default too).
export const ALL_DAY_REMINDER_DEFAULT = "09:00:00";

/** The all-day sheet's hint: "Reminds you at 9:00 AM on Sat, Nov 14." */
export function allDayReminderSentence(enabled, time, dateLabel) {
  if (!enabled) return "No reminder for this.";
  return `Reminds you at ${formatClock(time)} on ${dateLabel}.`;
}

/**
 * Check a task, occurrence or all-day task off, or undo that. Resolves with
 * the item as it should now appear.
 */
export async function setTaskCompleted(task, completed) {
  if (isAllDay(task)) {
    const saved = await complete_all_day({ id: task.id, completed });
    return { ...task, ...saved, kind: "all_day" };
  }
  if (isOccurrence(task)) {
    await complete_occurrence({ item: task, completed });
    return { ...task, completed };
  }
  const saved = await modify_task({ id: task.id, task: { completed, fixed: task.fixed } });
  return { ...task, ...saved, kind: "task" };
}
