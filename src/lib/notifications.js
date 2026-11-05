// Reminders on this device: permission, registration with the backend, and
// what happens when a reminder arrives or is tapped.
//
// Two ways in, never both for one installation:
// - The iOS app (Capacitor) registers its APNs token through the official
//   @capacitor/push-notifications plugin ("ios").
// - A browser, or K. added to the Home Screen, subscribes with the Push API
//   and the service worker in public/sw.js ("web"). The iOS app's web view
//   never does this.
// Safari tabs on iPhone/iPad can't receive web push; only K. opened from the
// Home Screen (iOS 16.4+) can, so they're told to add it there instead.
//
// The backend decides when reminders go out; this file only tells it where
// to send them. Permission is asked for only when the user turns reminders
// on (enableReminders), never on launch.

import { Capacitor } from "@capacitor/core";
import { apiFetch, apiJson, jsonBody } from "./api";

const INSTALLATION_KEY = "k-installation-id";
const DEVICE_KEY = "k-push-device-id";
const NATIVE = Capacitor.isNativePlatform();

// --- what this device supports --------------------------------------------------

function isAppleTouchDevice() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
}

/**
 * "native": the iOS app. "web": a browser or Home Screen app with Web Push.
 * "home-screen": Safari on iPhone/iPad, which needs K. added to the Home
 * Screen first. "unsupported": anything else.
 */
export function reminderSupport() {
  if (NATIVE) return Capacitor.getPlatform() === "ios" ? "native" : "unsupported";
  const hasPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isAppleTouchDevice() && !isStandalone()) return "home-screen";
  return hasPush ? "web" : "unsupported";
}

/** "granted", "denied" or "prompt" (not asked yet). */
export async function reminderPermission() {
  const support = reminderSupport();
  if (support === "native") {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const { receive } = await PushNotifications.checkPermissions();
    return receive === "granted" ? "granted" : receive === "denied" ? "denied" : "prompt";
  }
  if (support === "web") {
    return Notification.permission === "default" ? "prompt" : Notification.permission;
  }
  return "denied";
}

/** True when this device is registered for reminders right now. */
export function isRegisteredHere() {
  return readStorage(DEVICE_KEY) !== null;
}

// --- registration ----------------------------------------------------------------

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage blocked: registration still works, it just isn't remembered.
  }
}

/** A random id for this installation, kept so a new token replaces the old one. */
function installationId() {
  let id = readStorage(INSTALLATION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    writeStorage(INSTALLATION_KEY, id);
  }
  return id;
}

async function registerWithBackend(body) {
  const device = await apiJson(
    "/notifications/devices/register",
    jsonBody("POST", { installation_id: installationId(), ...body }),
    { failure: "Turning on reminders failed" }
  );
  writeStorage(DEVICE_KEY, String(device.id));
  window.dispatchEvent(new CustomEvent("k:reminders-changed"));
  return device;
}

function base64UrlToBytes(value) {
  const padded = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function sameKey(a, b) {
  if (!a || !b) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((byte, i) => byte === b[i]);
}

async function registerWeb({ ask }) {
  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  let permission = Notification.permission;
  if (permission === "default" && ask) permission = await Notification.requestPermission();
  if (permission !== "granted") return false;

  const { vapid_public_key: publicKey } = await apiJson("/notifications/config", {}, { failure: "Reminders are unavailable" });
  if (!publicKey) throw new Error("Reminders aren't set up on the server yet");
  const key = base64UrlToBytes(publicKey);

  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !sameKey(subscription.options.applicationServerKey, key)) {
    // Made for another server key (rotated): it can't be used any more.
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

  await registerWithBackend({ platform: "web", subscription: subscription.toJSON() });
  return true;
}

// Waiting for the next APNs token from the "registration" listener.
let nativeTokenWaiters = [];

async function registerNative({ ask }) {
  const { PushNotifications } = await import("@capacitor/push-notifications");
  let { receive } = await PushNotifications.checkPermissions();
  if (receive !== "granted" && receive !== "denied" && ask) {
    ({ receive } = await PushNotifications.requestPermissions());
  }
  if (receive !== "granted") return false;

  const token = new Promise((resolve, reject) => {
    nativeTokenWaiters.push({ resolve, reject });
    setTimeout(() => reject(new Error("Couldn't reach Apple's push service")), 15000);
  });
  await PushNotifications.register();
  await registerWithBackend({ platform: "ios", token: await token });
  return true;
}

/**
 * Turn reminders on for this device: asks for permission (the user just
 * chose to), then registers. Resolves true when on, false when permission
 * was refused.
 */
export async function enableReminders() {
  const support = reminderSupport();
  if (support === "native") return registerNative({ ask: true });
  if (support === "web") return registerWeb({ ask: true });
  return false;
}

/**
 * After sign-in: if this device already has permission, register again
 * quietly (the token or subscription may have changed, or another account
 * used this device). Never prompts.
 */
export async function refreshRegistration() {
  try {
    const support = reminderSupport();
    if (support === "native" && (await reminderPermission()) === "granted") await registerNative({ ask: false });
    if (support === "web" && Notification.permission === "granted") await registerWeb({ ask: false });
  } catch {
    // Offline or not configured: the next sign-in tries again.
  }
}

/** Stop reminders here (turned off, or signing out). Best effort. */
export async function disableReminders() {
  const deviceId = readStorage(DEVICE_KEY);
  writeStorage(DEVICE_KEY, null);
  window.dispatchEvent(new CustomEvent("k:reminders-changed"));
  if (deviceId) {
    await apiFetch(`/notifications/devices/${deviceId}`, { method: "DELETE" }).catch(() => {});
  }
  if (reminderSupport() === "web") {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    await subscription?.unsubscribe().catch(() => {});
  }
}

// --- arriving and tapped reminders ------------------------------------------------

/** Go to the item a reminder is about: "/calendar?task=12" and the like. */
export function openReminderUrl(url) {
  if (!url || !url.startsWith("/")) return;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.dispatchEvent(new CustomEvent("k:open-item"));
}

/**
 * Set up once, before the app renders, so a tap that launched the app is
 * not missed. ``onForeground({ title, body, url })`` is called for a
 * reminder that arrives while K. is open in the iOS app (the system shows
 * no banner then; see capacitor.config.json). In a browser the service
 * worker always shows the notification, so there's no in-page copy; a
 * click on it in an open tab arrives here as a "k:open" message.
 */
export async function listenForReminders(onForeground) {
  if (NATIVE && Capacitor.getPlatform() === "ios") {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    await PushNotifications.removeAllListeners();
    await PushNotifications.addListener("registration", ({ value }) => {
      nativeTokenWaiters.forEach(({ resolve }) => resolve(value));
      nativeTokenWaiters = [];
    });
    await PushNotifications.addListener("registrationError", ({ error }) => {
      nativeTokenWaiters.forEach(({ reject }) => reject(new Error(error || "Push registration failed")));
      nativeTokenWaiters = [];
    });
    await PushNotifications.addListener("pushNotificationReceived", (notification) => {
      onForeground({ title: notification.title, body: notification.body, url: notification.data?.url });
    });
    await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      openReminderUrl(notification.data?.url);
    });
    return;
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data?.type === "k:open") openReminderUrl(event.data.url);
    });
  }
}
