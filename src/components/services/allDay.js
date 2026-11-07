import { apiJson, jsonBody } from "../../lib/api";

// All-day tasks (/all-day): items for whole days, with no time of day. Dates
// travel as local "YYYY-MM-DD" strings and end_date is inclusive: a task on
// one day has start_date === end_date. They never block time, so they live
// apart from the timed items /calendar returns.

/** All-day tasks overlapping the days ``start``..``end``, both included. */
export async function get_all_day({ start, end }) {
  const params = new URLSearchParams({ start, end });
  const data = await apiJson(`/all-day?${params}`, {}, { failure: "Failed to load all-day tasks" });
  return Array.isArray(data) ? data : [];
}

export function get_one_all_day({ id }) {
  return apiJson(`/all-day/${encodeURIComponent(id)}`, {}, { failure: "Failed to load the all-day task" });
}

export function add_all_day({ task }) {
  return apiJson("/all-day", jsonBody("POST", task), { failure: "Failed to create the all-day task" });
}

export function modify_all_day({ id, changes }) {
  return apiJson(`/all-day/${id}`, jsonBody("PATCH", changes), { failure: "Failed to modify the all-day task" });
}

export function delete_all_day({ id }) {
  return apiJson(`/all-day/${id}`, { method: "DELETE" }, { failure: "Failed to delete the all-day task" });
}

/** Check an all-day task off, or undo that. */
export function complete_all_day({ id, completed }) {
  return apiJson(
    `/all-day/${id}/complete`,
    { method: completed ? "POST" : "DELETE" },
    { failure: "Failed to update the all-day task" }
  );
}
