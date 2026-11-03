import { apiJson, jsonBody } from "../../lib/api";

// Recurring tasks: the whole series (/recurring/{id}) and one occurrence of
// it (/recurring/{id}/occurrences/{YYYY-MM-DD}).

function request(path, { method = "GET", body } = {}) {
  return apiJson(path, body !== undefined ? jsonBody(method, body) : { method });
}

const occurrencePath = (item) =>
  `/recurring/${item.recurring_task_id}/occurrences/${item.occurrence_date}`;

/** Move this occurrence only. */
export function move_occurrence({ item, start, end }) {
  return request(occurrencePath(item), {
    method: "PUT",
    body: { start_time: start.toISOString(), end_time: end.toISOString() },
  });
}

/** Cancel this occurrence only. */
export function cancel_occurrence({ item }) {
  return request(occurrencePath(item), { method: "DELETE" });
}

/** Check this occurrence off, or undo that. */
export function complete_occurrence({ item, completed }) {
  return request(`${occurrencePath(item)}/complete`, {
    method: completed ? "POST" : "DELETE",
  });
}

/** Turn this occurrence into a one-off task with ``changes`` applied. */
export function detach_occurrence({ item, changes }) {
  return request(`${occurrencePath(item)}/detach`, { method: "POST", body: changes });
}

/** Edit the whole series from today on. */
export function modify_series({ id, changes }) {
  return request(`/recurring/${id}`, { method: "PATCH", body: changes });
}

/** End the whole series; past occurrences stay. */
export function delete_series({ id }) {
  return request(`/recurring/${id}`, { method: "DELETE" });
}
