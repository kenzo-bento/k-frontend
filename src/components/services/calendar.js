import { apiJson } from "../../lib/api";

// Everything on the user's schedule overlapping [start, end): one-off tasks
// (kind "task") and occurrences of recurring tasks (kind "occurrence"),
// which the server expands for exactly this range.
export async function get_calendar({ start, end }) {
  const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
  const data = await apiJson(`/calendar?${params}`, {}, { failure: "Failed to load the calendar" });
  return Array.isArray(data) ? data : [];
}
