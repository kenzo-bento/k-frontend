const API_URL = "http://127.0.0.1:8000";

export async function create_task({ input, token }) {
    const response = await fetch(`${API_URL}/prompt`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify({ input }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ?? `Prompt failed: ${response.status}`
    );
  }

  return data;
}

export async function get_tasks(token) {
    const response = await fetch(`${API_URL}/task`, {
        method: "GET",
        headers: {
            "Authorization" : `Bearer ${token}`,
        }
    });

    const data = await response.json().catch(()=> null);
    if (!response.ok) {
        throw new Error(
            data?.detail ?? `Failed to fetch tasks: ${response.status}`
        );
    }
    return data;
}

export async function get_tasks_next_week(token) {
    const response = await fetch(`${API_URL}/task/week`, {
        method: "GET",
        headers: {
            "Authorization" : `Bearer ${token}`,
        }
    });

    const data = await response.json().catch(()=> null);
    if (!response.ok) {
        throw new Error(
            data?.detail ?? `Failed to fetch tasks: ${response.status}`
        );
    }
    return data;
}

export async function modify_task({ id, task, token }){
    const response = await fetch(`${API_URL}/task/${id}`, {
        method: "PATCH",
        headers: {
            "Content-Type" : "application/json",
            "Authorization" : `Bearer ${token}`,
        },
        body: JSON.stringify(task),
    });

    if (!response.ok) {
        throw new Error(`Failed to modify task: ${response.status}`);
  }

  return response.json();
}

export async function delete_task({ id, token }){
    const response = await fetch(`${API_URL}/task/${id}`,{
        method: "DELETE",
        headers: {"Authorization" : `Bearer ${token}`,
    },
    });

    if (!response.ok) {
        throw new Error(`Failed to delete task: ${response.status}`);
    }

    return response.json()
}