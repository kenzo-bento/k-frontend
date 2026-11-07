import { useEffect, useState } from "react";
import { ClockIcon } from "../icons";
import { Spinner } from "../ui/controls";
import { useToast } from "../ui/Toast";
import { update_timezone } from "../services/auth";
import { deviceTimeZone, keepZone, keptZone, sameZone, zoneCity } from "../../lib/timezone";

/**
 * When this device is in another time zone than the one K. plans in (after
 * travelling, say), asks whether to switch. Checked again whenever the app
 * comes back to the foreground. "Keep" is remembered for that zone on this
 * device, so it doesn't ask on every launch.
 */
export default function TimezoneBanner({ user, onChange }) {
  const toast = useToast();
  const [device, setDevice] = useState(deviceTimeZone);
  const [kept, setKept] = useState(keptZone);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function check() {
      if (document.visibilityState === "visible") setDevice(deviceTimeZone());
    }
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  const home = user?.timezone;
  if (!home || !device || sameZone(device, home) || kept === device) return null;

  async function switchZone() {
    setBusy(true);
    try {
      onChange(await update_timezone(device));
      toast.success(`K. now plans in ${zoneCity(device)} time`);
    } catch (err) {
      toast.error(err.message || "Your time zone couldn't be changed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function keep() {
    keepZone(device);
    setKept(device);
  }

  return (
    <div className="tz-banner-wrap">
      <div className="tz-banner notice notice-info" role="status">
        <ClockIcon />
        <p className="notice-text">
          This device is on <strong>{zoneCity(device)} time</strong>, but K. plans in{" "}
          <strong>{zoneCity(home)} time</strong>. Switching changes how K. reads times you give it and your day&rsquo;s
          hours; what&rsquo;s already planned stays put.
        </p>
        <div className="tz-banner-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={switchZone} disabled={busy}>
            {busy && <Spinner small />}
            Use {zoneCity(device)} time
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={keep} disabled={busy}>
            Keep {zoneCity(home)} time
          </button>
        </div>
      </div>
    </div>
  );
}
