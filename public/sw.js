// K.'s service worker: shows reminders pushed by the backend (Web Push),
// even when no K. tab is open, and opens the task when one is clicked.
//
// It does no caching: the app itself always comes from the network.
// Served from the site root (public/sw.js → /sw.js) so its scope is the
// whole app.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "Upcoming task";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
      // The same reminder replaces itself instead of stacking.
      tag: data.tag || data.reminder_key || undefined,
      renotify: false,
      timestamp: Date.now(),
      data: {
        url: data.url || "/calendar",
        task_id: data.task_id ?? null,
        recurring_task_id: data.recurring_task_id ?? null,
        occurrence_date: data.occurrence_date ?? null,
      },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/calendar", self.location.origin);

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).origin === url.origin);
      if (open) {
        // An open K. tab: let the app navigate itself (it keeps its state
        // and session), then bring it forward.
        open.postMessage({ type: "k:open", url: url.pathname + url.search });
        await open.focus().catch(() => {});
        return;
      }
      await self.clients.openWindow(url.href);
    })()
  );
});

// The browser replaced the subscription (expiry, key change). Subscribe
// again with the same server key; the app re-registers the new one with
// the backend the next time it starts (lib/notifications.js).
self.addEventListener("pushsubscriptionchange", (event) => {
  const key = event.oldSubscription?.options?.applicationServerKey;
  if (!key) return;
  event.waitUntil(self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
});
