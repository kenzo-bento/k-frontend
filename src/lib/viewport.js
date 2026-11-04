import { Capacitor } from "@capacitor/core";

/**
 * Phone viewport glue that CSS can't do alone.
 *
 * - Keeps `--kb-inset` on <html> equal to the height of the on-screen
 *   keyboard, so sheets, dialogs, toasts and the save bar sit above it.
 *   iOS overlays the keyboard on the page instead of resizing it, which
 *   only shows up in `visualViewport`.
 * - In the iOS app, turns off page zoom the way a native app has none.
 *   The website keeps pinch zoom.
 */
export function setUpViewport() {
  if (typeof window === "undefined") return;

  if (Capacitor.isNativePlatform()) {
    const meta = document.querySelector('meta[name="viewport"]');
    if (meta && !meta.content.includes("maximum-scale")) {
      meta.content += ", maximum-scale=1, user-scalable=no";
    }
  }

  const vv = window.visualViewport;
  if (!vv || !window.matchMedia("(pointer: coarse)").matches) return;

  const root = document.documentElement;
  let frame = 0;

  function update() {
    frame = 0;
    // Pinch zoom also shrinks the visual viewport; that isn't a keyboard.
    if (Math.abs(vv.scale - 1) > 0.01) return;
    const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    // Under 80px is the toolbar settling, not a keyboard.
    root.style.setProperty("--kb-inset", `${inset > 80 ? inset : 0}px`);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  vv.addEventListener("resize", schedule);
  vv.addEventListener("scroll", schedule);
}
