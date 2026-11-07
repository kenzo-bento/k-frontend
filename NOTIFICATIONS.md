# Reminders: the client side

The backend decides when reminders go out (see `backend/NOTIFICATIONS.md`);
the app only tells it where to send them. Everything client-side is in
`src/lib/notifications.js`.

## Two ways in, one per installation

| Where K. runs | How it registers | Platform |
|---|---|---|
| The iOS app (Capacitor) | APNs token via `@capacitor/push-notifications` | `ios` |
| A desktop or Android browser | Push API subscription + `public/sw.js` | `web` |
| K. on the iPhone/iPad Home Screen (iOS 16.4+) | Push API subscription + `public/sw.js` | `web` |
| A Safari tab on iPhone/iPad | Not supported by iOS — Settings tells the user to add K. to the Home Screen | — |

The iOS app's web view never registers for Web Push, so one installation is
never in both systems. Each installation has a random id (localStorage
`k-installation-id`) so a new token or subscription replaces its old
registration.

**Permission is asked for only when the user turns reminders on** (Settings
→ Reminders → Turn on). After every sign-in, a device that already has
permission re-registers quietly (no prompt). Signing out removes this
device's registration first, so a shared device stops getting the previous
account's reminders.

## What happens with a reminder

- **Browser / Home Screen app:** the service worker shows it (title, body,
  K. icon, badge; the reminder's tag means a repeat replaces it). A click
  focuses an open K. tab and navigates it, or opens a new window, at
  `/calendar?task=12`, `/calendar?occurrence=3:2026-11-05` or
  `/calendar?all_day=9`; the calendar
  opens that item's sheet.
- **iOS app in the background or closed:** iOS shows the notification; a tap
  opens the app at the item (`pushNotificationActionPerformed`).
- **iOS app in the foreground:** iOS shows no banner
  (`presentationOptions: []` in `capacitor.config.json`); the app shows a
  toast with a View button instead — never both.

## Deploying the web app (Vercel)

- `public/sw.js`, `public/manifest.webmanifest` and `public/icons/` are
  served from the site root. Vercel serves real files before the SPA
  rewrite, so no rewrite changes are needed. `vercel.json` sends
  `Cache-Control: no-cache` for `/sw.js` so a new service worker is picked
  up promptly.
- Web Push and service workers need HTTPS (localhost is exempt in
  development).
- No frontend environment variable is needed: the VAPID public key comes
  from `GET /notifications/config`.

## The iOS app: Apple Developer and Xcode (manual)

Already in the repo: `ios/App/App/App.entitlements` with `aps-environment`,
`CODE_SIGN_ENTITLEMENTS` set for Debug and Release, `AppDelegate` forwarding
the device token to Capacitor, and the plugin in the Swift package
(`npx cap sync ios`).

1. **App ID:** developer.apple.com → Identifiers → `com.kenneth.k` →
   enable **Push Notifications** → Save. (With automatic signing Xcode can
   do this when you add the capability.)
2. **Xcode:** open `ios/App/App.xcodeproj` → target **App** → Signing &
   Capabilities. The Push Notifications capability should show (from the
   entitlements file); if Xcode reports a provisioning mismatch, remove and
   re-add **+ Capability → Push Notifications** so it regenerates the
   profile.
3. **APNs key:** create the `.p8` and set the `APNS_*` variables on Render
   (backend doc).
4. **Environment:** builds run from Xcode use the APNs sandbox; TestFlight
   and App Store builds use production (Xcode re-signs `aps-environment`
   on export). The backend tries the other environment once if a token is
   refused as a bad device token, and remembers which worked.
5. **Physical iPhone:** the simulator can't receive real APNs pushes from
   the backend reliably; test on a device.

## Test on devices (manual)

1. iPhone app: Settings → Reminders → Turn on → Allow. Create a task 20
   minutes out. Lock the phone: the reminder arrives 15 minutes before;
   tap it → K. opens on that task.
2. Same with the app open: a toast "… starts in 15 minutes" with View; no
   system banner.
3. Change the task's reminder to 1 hour / turn it off / move the task:
   only the current reminder arrives.
4. Sign out: no more reminders on that phone. Sign in again: they resume
   without a prompt.
5. Desktop Chrome/Firefox/Safari: same flow with K. closed (no tab open).
6. iPhone Safari: Settings → Reminders says to add K. to the Home Screen;
   do so, open it from there, turn on, repeat step 1.
