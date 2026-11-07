import { apiFetch, apiJson, jsonBody } from "../../lib/api";

// /prompt streams Server-Sent Events while the agents work:
//   event: status      data: {"stage": "characterizing"}
//   event: understood  data: {"summary": "Adding a meeting on Thursday"}
//   event: clarify     data: {"kind", "question", "options": [{label, answer}],
//                             "allow_free_text", "original_prompt"}
//   event: complete    data: {"tasks": [...], "series": [...], "all_day": [...]}
//   event: error       data: {"message": "..."}
// EventSource can't POST or send the Authorization header, so the stream is
// read by hand. Resolves with { items, series, allDay }: the tasks and
// occurrences it created or changed, the recurring series it created or
// changed, and the all-day tasks it created or changed (kind "all_day").
// When K. needs to ask something first, resolves with { clarification }
// instead and nothing was saved; answer it by calling again with
// ``followUp`` ({ original_prompt, question, answer }) and the answer as
// ``input``. Rejects on an error event.
//
// apiFetch adds the access token, refreshing it first if it's about to
// expire; a 401 arrives before the stream starts, so its refresh-and-retry
// covers the stream too.
export async function create_task({ input, followUp, onStatus, onUnderstood }) {
  const response = await apiFetch("/prompt", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "text/event-stream",
    },
    // The web app can show K.'s questions; Siri can't, so the server only
    // asks when told it may.
    body: JSON.stringify({ input, allow_clarification: true, ...(followUp ? { follow_up: followUp } : {}) }),
  });

  // Auth and validation failures happen before the stream starts and
  // still arrive as ordinary JSON errors.
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => null);
    const detail = typeof data?.detail === "string" ? data.detail : null;
    throw new Error(detail ?? `Prompt failed: ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

    // Events are separated by a blank line; keep any partial event.
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop();

    for (const block of blocks) {
      const { event, data } = parseEvent(block);
      if (data === null) continue;

      if (event === "status") {
        onStatus?.(data.stage);
      } else if (event === "understood") {
        if (data.summary) onUnderstood?.(data.summary);
      } else if (event === "clarify") {
        reader.cancel().catch(() => {});
        return { clarification: { ...data, options: data.options ?? [] } };
      } else if (event === "complete") {
        reader.cancel().catch(() => {});
        return {
          items: data.tasks ?? [],
          series: data.series ?? [],
          allDay: (data.all_day ?? []).map((item) => ({ ...item, kind: "all_day" })),
        };
      } else if (event === "error") {
        reader.cancel().catch(() => {});
        throw new Error(data.message ?? "Something went wrong while planning.");
      }
    }
  }

  throw new Error("The connection closed before planning finished.");
}

function parseEvent(block) {
  let event = "message";
  const dataLines = [];

  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
  }

  if (dataLines.length === 0) return { event, data: null };

  try {
    return { event, data: JSON.parse(dataLines.join("\n")) };
  } catch {
    return { event, data: null };
  }
}

// Creates one task directly, without the planner. Fails with the server's
// message (e.g. what it overlaps) when the time is taken.
export function add_task({ task }) {
  return apiJson("/task", jsonBody("POST", task), { failure: "Failed to create task" });
}

export function modify_task({ id, task }) {
  return apiJson(`/task/${id}`, jsonBody("PATCH", task), { failure: "Failed to modify task" });
}

export function delete_task({ id }) {
  return apiJson(`/task/${id}`, { method: "DELETE" }, { failure: "Failed to delete task" });
}
