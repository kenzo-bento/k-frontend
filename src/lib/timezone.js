// The user's K. time zone versus this device's. K. reads typed times, the
// routine and all-day reminders in the K. time zone (profile), so after
// travelling the two can differ; the app asks before switching.

const KEEP_KEY = "k:timezone-kept";

/** This device's IANA time zone, or null. */
export function deviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** "America/New_York" → "New York"; "UTC" → "UTC". */
export function zoneCity(timeZone) {
  if (!timeZone) return "";
  return timeZone.split("/").pop().replace(/_/g, " ");
}

function offsetAt(timeZone, date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" }).formatToParts(date);
  return parts.find((part) => part.type === "timeZoneName")?.value;
}

/** Whether two zone names keep the same clock all year (aliases like
 * Asia/Calcutta and Asia/Kolkata), so switching would change nothing. */
export function sameZone(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  try {
    const now = Date.now();
    const month = 30 * 24 * 3600 * 1000;
    return [0, 3, 6, 9].every((n) => offsetAt(a, new Date(now + n * month)) === offsetAt(b, new Date(now + n * month)));
  } catch {
    return false;
  }
}

/** Every zone this browser knows, for the Settings picker. */
export function allTimeZones() {
  try {
    return Intl.supportedValuesOf?.("timeZone") ?? [];
  } catch {
    return [];
  }
}

/** The device zone the user chose not to switch to, on this device. */
export function keptZone() {
  try {
    return localStorage.getItem(KEEP_KEY);
  } catch {
    return null;
  }
}

export function keepZone(timeZone) {
  try {
    localStorage.setItem(KEEP_KEY, timeZone);
  } catch {
    // Without storage the banner just asks again next time.
  }
}
