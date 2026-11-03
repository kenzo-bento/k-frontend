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
import { apiJson } from "../../lib/api";

const API_URL = import.meta.env.VITE_GOOGLE_API_URL || import.meta.env.VITE_API_URL;

export function connect_google() {
  // Keep the binding cookie the callback checks.
  return apiJson("/google/connect", { credentials: "include" },
                 { base: API_URL, failure: "Connecting Google Calendar failed" });
}

export function get_google_status() {
  return apiJson("/google/status", {}, { base: API_URL, failure: "Checking Google Calendar failed" });
}

export function disconnect_google() {
  return apiJson("/google/disconnect", { method: "DELETE" },
                 { base: API_URL, failure: "Disconnecting Google Calendar failed" });
}

// Sends the browser to Google's consent screen. Google then redirects to the
// backend callback, which returns the user to /settings, where the app
// starts again and resumes the session from the refresh cookie.
export async function start_google_connect() {
  const { authorization_url } = await connect_google();
  window.location.assign(authorization_url);
}
