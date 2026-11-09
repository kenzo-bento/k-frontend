import { apiJson, jsonBody } from "../../lib/api";

// Feedback on how things went (POST /feedback), and what K. has learned
// from it (/memories). Feedback is stored at once; what K. learns from it
// is worked out on the server afterwards.

/** Tell K. how ``item`` (a task or an occurrence) went. */
export function send_feedback({ item, text }) {
  const body = { raw_text: text };
  if (item?.kind === "occurrence") {
    body.item = { kind: "occurrence", recurring_task_id: item.recurring_task_id, occurrence_date: item.occurrence_date };
  } else if (item?.kind === "all_day") {
    body.item = { kind: "all_day", all_day_task_id: item.id };
  } else if (item?.id != null) {
    body.task_id = item.id;
  }
  return apiJson("/feedback", jsonBody("POST", body), { failure: "Sending your note failed" });
}

export async function list_memories() {
  const data = await apiJson("/memories", {}, { failure: "Loading what K. has learned failed" });
  return Array.isArray(data) ? data : [];
}

export function forget_memory({ id }) {
  return apiJson(`/memories/${id}`, { method: "DELETE" }, { failure: "Forgetting that failed" });
}
