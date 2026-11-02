// The OAuth flow ties itself to the browser with a cookie set by /google/connect
// and read by /google/callback. The callback lives on the backend host (the
// GOOGLE_REDIRECT_URI), so these calls must use that same host or the cookie
// set here will never reach the callback.
//
// Deployed, that host is the frontend's own origin, which proxies /google to
// the backend (vercel.json) so the cookie is first-party. Other API calls go
// straight to the backend through VITE_API_URL, because the proxy times out
// on long requests such as /prompt. Without VITE_GOOGLE_API_URL (local
// development) these calls use VITE_API_URL like the rest.
const API_URL = import.meta.env.VITE_GOOGLE_API_URL || import.meta.env.VITE_API_URL;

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
