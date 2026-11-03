import { apiJson } from "../../lib/api";

// Login, refresh and logout live in lib/api.js with the session itself.

const API_URL = import.meta.env.VITE_API_URL;

export async function register(userData) {
  const response = await fetch(`${API_URL}/user/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: userData.username,
      email: userData.email,
      password: userData.password,
      timezone: userData.timezone,
    }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.detail ?? `Registration failed: ${response.status}`);
  }

  return data;
}

export function get_me() {
  return apiJson("/user/me", {}, { failure: "Loading account failed" });
}
