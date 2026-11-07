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
import { Capacitor, registerPlugin } from "@capacitor/core";
import { apiJson, jsonBody } from "../../lib/api";

// In the iPhone app, Google's consent screen opens in the system sign-in
// sheet (GooglePlugin.swift) instead: the app's web view and Safari don't
// share the binding cookie, and Google refuses sign-in in web views.
const NATIVE = Capacitor.isNativePlatform();
const KGoogle = NATIVE ? registerPlugin("KGoogle") : null;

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
//
// In the iPhone app the page stays put: resolves true once connected, false
// if the user closed the sign-in sheet. In the browser it navigates away
// and resolves undefined.
export async function start_google_connect() {
  if (NATIVE) return connect_in_app();
  const { authorization_url } = await connect_google();
  window.location.assign(authorization_url);
}

async function connect_in_app() {
  const failure = "Connecting Google Calendar failed";
  const { authorization_url, binding, callback_scheme } = await apiJson(
    "/google/connect?native=true", {}, { base: API_URL, failure }
  );

  let callback;
  try {
    ({ url: callback } = await KGoogle.authorize({ url: authorization_url, callbackScheme: callback_scheme }));
  } catch (err) {
    if (err?.code === "CANCELED") return false;
    throw new Error("Google sign-in couldn't open. Try again.", { cause: err });
  }

  const params = new URL(callback).searchParams;
  if (params.get("error")) {
    throw new Error(
      params.get("error") === "access_denied"
        ? "Google Calendar wasn't connected because access was declined."
        : "Google Calendar couldn't be connected. Try again."
    );
  }

  await apiJson(
    "/google/native-callback",
    jsonBody("POST", { code: params.get("code"), state: params.get("state"), binding }),
    { base: API_URL, failure }
  );
  return true;
}
