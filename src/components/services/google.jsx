// The OAuth flow ties itself to the browser with a cookie set by /google/connect
// and read by /google/callback. The callback lives at localhost:8000 (the
// GOOGLE_REDIRECT_URI), so these calls must use the same host: a cookie set
// for 127.0.0.1 would never reach localhost, and the browser refuses to store
// it from 127.0.0.1 anyway because that is a different site from localhost:5173.
const API_URL = "http://localhost:8000";

export async function connect_google({ token }) {
  const response = await fetch(`${API_URL}/google/connect`, {
    method: "GET",
    headers: { "Authorization": `Bearer ${token}` },
    // Keep the binding cookie the callback checks.
    credentials: "include",
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ?? `Connecting Google Calendar failed: ${response.status}`
    );
  }

  return data;
}

export async function get_google_status({ token }) {
  const response = await fetch(`${API_URL}/google/status`, {
    method: "GET",
    headers: { "Authorization": `Bearer ${token}` },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ?? `Checking Google Calendar failed: ${response.status}`
    );
  }

  return data;
}

export async function disconnect_google({ token }) {
  const response = await fetch(`${API_URL}/google/disconnect`, {
    method: "DELETE",
    headers: { "Authorization": `Bearer ${token}` },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ?? `Disconnecting Google Calendar failed: ${response.status}`
    );
  }

  return data;
}

// Sends the browser to Google's consent screen. Google then redirects to the
// backend callback, which returns the user to /settings.
export async function start_google_connect({ token }) {
  const { authorization_url } = await connect_google({ token });
  window.location.assign(authorization_url);
}
