import { apiFetch, apiJson, jsonBody } from "../../lib/api";

// /prompt streams Server-Sent Events while the agents work:
//   event: status    data: {"stage": "characterizing"}
//   event: complete  data: {"tasks": [...], "series": [...]}
//   event: error     data: {"message": "..."}
// EventSource can't POST or send the Authorization header, so the stream is
// read by hand. Resolves with { items, series }: the tasks and occurrences
// it created or changed, and the recurring series it created or changed.
// Rejects on an error event.
//
// apiFetch adds the access token, refreshing it first if it's about to
// expire; a 401 arrives before the stream starts, so its refresh-and-retry
// covers the stream too.
export async function create_task({ input, onStatus }) {
  const response = await apiFetch("/prompt", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "text/event-stream",
    },
    body: JSON.stringify({ input }),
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
      } else if (event === "complete") {
        reader.cancel().catch(() => {});
        return { items: data.tasks ?? [], series: data.series ?? [] };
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
