// The signed-in session and every authenticated request.
//
// The access token is a short-lived JWT (15 minutes) kept in memory only:
// never in sessionStorage or localStorage, where any script could read it.
// What keeps the user signed in is the k_refresh cookie, which is HttpOnly
// and only sent to /user/auth/*. On start, after a reload, and after
// coming back from Google's consent screen, POST /user/auth/refresh turns
// that cookie into a new access token.
//
// Auth calls (login, refresh, logout) must reach the backend through the
// frontend's own origin, so the cookie is first-party: deployed, Vercel
// rewrites /user/* to the backend. VITE_AUTH_API_URL is "" for that (same
// origin); if it's unset, the Google proxy origin is used, then the API
// URL (local development, where the backend shares the site anyway).
// Everything else goes straight to VITE_API_URL, because the proxy times
// out on long requests such as /prompt.

const API_URL = import.meta.env.VITE_API_URL;
const AUTH_URL =
  import.meta.env.VITE_AUTH_API_URL ?? (import.meta.env.VITE_GOOGLE_API_URL || API_URL);

// The backend refuses refresh and logout without this header (CSRF).
const CSRF_HEADER = { "X-K-Refresh": "1" };

// Refresh this long before the access token expires.
const REFRESH_AHEAD_MS = 60 * 1000;
// Before a request, refresh if the token has less than this left.
const NEARLY_EXPIRED_MS = 30 * 1000;

let accessToken = null;
let expiresAt = 0;
let refreshTimer = null;
let inflight = null;
const listeners = new Set();

// Tabs tell each other when the user signs out: a flag, never the token.
const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("k-auth") : null;
const SIGNED_OUT_KEY = "k-signed-out";

channel?.addEventListener("message", (event) => {
  if (event.data === "signed-out") endSession(false);
});

if (typeof window !== "undefined" && !channel) {
  window.addEventListener("storage", (event) => {
    if (event.key === SIGNED_OUT_KEY) endSession(false);
  });
}

function broadcastSignedOut() {
  if (channel) {
    channel.postMessage("signed-out");
    return;
  }
  try {
    localStorage.setItem(SIGNED_OUT_KEY, String(Date.now()));
  } catch {
    // Storage blocked: other tabs find out on their next refresh.
  }
}

/** Subscribe to sign-in/sign-out; ``listener(signedIn)``. Returns an unsubscribe. */
export function onAuthChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(signedIn) {
  listeners.forEach((listener) => listener(signedIn));
}

function startSession(data) {
  const wasSignedIn = accessToken !== null;
  accessToken = data.access_token;
  expiresAt = Date.now() + (data.expires_in ?? 900) * 1000;

  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refresh().catch(() => {
      // A network hiccup; the next request refreshes on demand.
    });
  }, Math.max(0, expiresAt - Date.now() - REFRESH_AHEAD_MS));

  if (!wasSignedIn) notify(true);
}

function endSession(broadcast) {
  const wasSignedIn = accessToken !== null;
  accessToken = null;
  expiresAt = 0;
  clearTimeout(refreshTimer);
  if (broadcast) broadcastSignedOut();
  if (wasSignedIn) notify(false);
}

export function isSignedIn() {
  return accessToken !== null;
}

/**
 * Exchange the refresh cookie for a new access token. Parallel callers
 * share one request. Resolves true when signed in, false when the cookie
 * is missing, expired or revoked (the session then ends). Rejects on a
 * network error or server failure, which says nothing about the session.
 */
export function refresh() {
  if (!inflight) {
    inflight = (async () => {
      const response = await fetch(`${AUTH_URL}/user/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: CSRF_HEADER,
      });
      if (response.ok) {
        startSession(await response.json());
        return true;
      }
      if (response.status === 401 || response.status === 403) {
        endSession(false);
        return false;
      }
      throw new Error(`Refreshing the session failed: ${response.status}`);
    })().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

/**
 * On app start: is there a session to resume? Network errors and server
 * failures (a backend still waking up, a proxy timeout) are retried rather
 * than taken as "signed out".
 */
export async function resumeSession({ attempts = 4 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await refresh();
    } catch (err) {
      if (attempt >= attempts) throw err;
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
}

/** Log in; ``rememberMe`` keeps the user signed in across browser restarts. */
export async function login(username, password, rememberMe = true) {
  const form = new URLSearchParams({ username, password, remember_me: String(rememberMe) });
  const response = await fetch(`${AUTH_URL}/user/token`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });

  if (!response.ok) {
    throw new Error(response.status === 429 ? "Too many attempts; try again in a minute" : "Invalid username or password");
  }
  startSession(await response.json());
}

/** Sign out here: revoke this browser's refresh token. */
export async function logout() {
  try {
    await fetch(`${AUTH_URL}/user/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: CSRF_HEADER,
    });
  } finally {
    endSession(true);
  }
}

/** Sign out on every device. */
export async function logoutAll() {
  const response = await apiFetch(
    "/user/auth/logout-all",
    { method: "POST", headers: CSRF_HEADER, credentials: "include" },
    { base: AUTH_URL }
  );
  if (!response.ok) {
    throw new Error(`Signing out everywhere failed: ${response.status}`);
  }
  endSession(true);
}

function withAuth(options) {
  return {
    ...options,
    headers: { ...(options.headers ?? {}), Authorization: `Bearer ${accessToken}` },
  };
}

/**
 * ``fetch`` for authenticated API calls. Adds the access token, refreshing
 * first if it's missing or about to expire. On a 401 it refreshes once and
 * retries; if that fails the session ends and the 401 is returned. Returns
 * the Response, so streams (the /prompt SSE) can be read by the caller.
 */
export async function apiFetch(path, options = {}, { base = API_URL } = {}) {
  if (accessToken === null || expiresAt - Date.now() < NEARLY_EXPIRED_MS) {
    await refresh().catch(() => {});
  }

  const response = await fetch(`${base}${path}`, withAuth(options));
  if (response.status !== 401) return response;

  let renewed;
  try {
    renewed = await refresh();
  } catch {
    return response;
  }
  if (!renewed) return response;
  return fetch(`${base}${path}`, withAuth(options));
}

/** ``apiFetch`` plus JSON: resolves with the body, rejects with the server's detail. */
export async function apiJson(path, options = {}, { base = API_URL, failure = "Request failed" } = {}) {
  const response = await apiFetch(path, options, { base });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = Array.isArray(data?.detail) ? data.detail[0]?.msg : data?.detail;
    const error = new Error(typeof detail === "string" ? detail : `${failure}: ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

/** JSON request body helper. */
export function jsonBody(method, body) {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}
