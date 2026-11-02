import { useEffect, useState } from "react";
import {
  get_google_status,
  disconnect_google,
  start_google_connect,
} from "../components/services/google";
import { get_profile, update_profile } from "../components/services/profile";
import { FOCUS_TIMES } from "../data/focusTimes";
import PageHeader from "../components/PageHeader";
import { CloseIcon, GoogleIcon } from "../components/icons";

// The API returns times as HH:MM:SS; time inputs want HH:MM.
function toFormProfile(data) {
  return {
    wake_time: data.wake_time.slice(0, 5),
    sleep_time: data.sleep_time.slice(0, 5),
    focus_time: data.focus_time,
    focus_length: data.focus_length,
    routine: data.routine ?? "",
  };
}

function isSameProfile(a, b) {
  return (
    a.wake_time === b.wake_time &&
    a.sleep_time === b.sleep_time &&
    a.focus_time === b.focus_time &&
    a.focus_length === b.focus_length &&
    a.routine === b.routine
  );
}

// Reasons the backend callback can send back in ?reason=.
const FAILURE_MESSAGES = {
  access_denied: "Google Calendar was not connected because access was declined.",
};

// The backend callback lands on /settings?google_connected=...; turn that into
// a one-off notice.
function readCallbackNotice() {
  const params = new URLSearchParams(window.location.search);
  const connected = params.get("google_connected");

  if (connected === "true") {
    return { type: "success", message: "Google Calendar connected." };
  }

  if (connected === "false") {
    return {
      type: "error",
      message:
        FAILURE_MESSAGES[params.get("reason")] ??
        "Could not connect Google Calendar. Please try again.",
    };
  }

  return null;
}

function SettingsSection({ title, description, children }) {
  return (
    <section className="settings-section">
      <div className="settings-section-intro">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      <div className="settings-section-body">{children}</div>
    </section>
  );
}

export default function SettingsPage({ token, user, onSignOut }) {
  const [notice, setNotice] = useState(readCallbackNotice);
  const [connected, setConnected] = useState(null);
  const [isWorking, setIsWorking] = useState(false);
  // savedProfile is what the server has; profile is the form being edited.
  const [savedProfile, setSavedProfile] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    // Drop the callback params so a refresh doesn't repeat the notice.
    if (window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function loadStatus() {
      try {
        const data = await get_google_status({ token });
        if (!cancelled) setConnected(data.connected);
      } catch (err) {
        if (!cancelled) setNotice({ type: "error", message: err.message });
      }
    }

    loadStatus();

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function loadProfile() {
      try {
        const data = toFormProfile(await get_profile({ token }));
        if (cancelled) return;
        setSavedProfile(data);
        setProfile(data);
      } catch (err) {
        if (!cancelled) setNotice({ type: "error", message: err.message });
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [token]);

  function handleProfileChange(event) {
    const { name, value } = event.target;

    setProfile((currentProfile) => ({
      ...currentProfile,
      [name]: name === "focus_length" ? Number(value) : value,
    }));
  }

  async function handleProfileSave(event) {
    event.preventDefault();
    setNotice(null);
    setIsSaving(true);

    try {
      const data = toFormProfile(
        await update_profile({ profile: { ...profile, routine: profile.routine.trim() || null }, token })
      );
      setSavedProfile(data);
      setProfile(data);
      setNotice({ type: "success", message: "Profile updated." });
    } catch (err) {
      setNotice({ type: "error", message: err.message });
    } finally {
      setIsSaving(false);
    }
  }

  const isProfileDirty =
    profile !== null && !isSameProfile(profile, savedProfile);

  async function handleConnect() {
    setNotice(null);
    setIsWorking(true);

    try {
      // Leaves the app on success, so working is only reset on failure.
      await start_google_connect({ token });
    } catch (err) {
      setNotice({ type: "error", message: err.message });
      setIsWorking(false);
    }
  }

  async function handleDisconnect() {
    setNotice(null);
    setIsWorking(true);

    try {
      await disconnect_google({ token });
      setConnected(false);
      setNotice({ type: "success", message: "Google Calendar disconnected." });
    } catch (err) {
      setNotice({ type: "error", message: err.message });
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <main className="page">
      <PageHeader title="Settings" meta="Your routine, connections and account" />

      <div className="page-body page-body-narrow settings">
        {notice && (
          <div
            className={`notice notice-${notice.type}`}
            role={notice.type === "error" ? "alert" : "status"}
          >
            <span>{notice.message}</span>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => setNotice(null)} aria-label="Dismiss">
              <CloseIcon />
            </button>
          </div>
        )}

        <SettingsSection
          title="Daily routine"
          description="K. plans around these. Changes apply to future plans, not to tasks already scheduled."
        >
          {profile === null ? (
            <div className="settings-skeleton">
              <div className="skeleton" style={{ height: 36 }} />
              <div className="skeleton" style={{ height: 36 }} />
              <div className="skeleton" style={{ height: 36, width: "60%" }} />
            </div>
          ) : (
            <form className="settings-form" onSubmit={handleProfileSave}>
              <div className="field-row">
                <div className="field">
                  <label className="field-label" htmlFor="wake_time">Wake up</label>
                  <input
                    className="input"
                    id="wake_time"
                    name="wake_time"
                    type="time"
                    value={profile.wake_time}
                    onChange={handleProfileChange}
                    required
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="sleep_time">Go to sleep</label>
                  <input
                    className="input"
                    id="sleep_time"
                    name="sleep_time"
                    type="time"
                    value={profile.sleep_time}
                    onChange={handleProfileChange}
                    required
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label className="field-label" htmlFor="focus_time">Best focus</label>
                  <select
                    className="select"
                    id="focus_time"
                    name="focus_time"
                    value={profile.focus_time}
                    onChange={handleProfileChange}
                    required
                  >
                    {FOCUS_TIMES.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="focus_length">Focus block (minutes)</label>
                  <input
                    className="input"
                    id="focus_length"
                    name="focus_length"
                    type="number"
                    min={5}
                    max={240}
                    step={5}
                    value={profile.focus_length}
                    onChange={handleProfileChange}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="routine">
                  Routine and preferences <span className="field-optional">Optional</span>
                </label>
                <textarea
                  className="input textarea"
                  id="routine"
                  name="routine"
                  rows={4}
                  maxLength={2000}
                  value={profile.routine}
                  onChange={handleProfileChange}
                  placeholder="e.g. Gym Mon/Wed/Fri at 6pm. No meetings before 10am."
                />
                <p className="field-hint">Anything else K. should plan around, in your own words.</p>
              </div>

              <div className="settings-actions">
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => setProfile(savedProfile)}
                  disabled={!isProfileDirty || isSaving}
                >
                  Reset
                </button>
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={!isProfileDirty || isSaving}
                >
                  {isSaving && <span className="spinner" />}
                  {isSaving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          )}
        </SettingsSection>

        <SettingsSection
          title="Integrations"
          description="Keep K. and your calendar in sync, in both directions."
        >
          <div className="integration">
            <span className="integration-logo">
              <GoogleIcon size={18} />
            </span>
            <div className="integration-info">
              <p className="integration-name">Google Calendar</p>
              <p className="integration-status">
                <span
                  className={`status-dot${connected ? " is-on" : ""}`}
                  aria-hidden="true"
                />
                {connected === null
                  ? "Checking…"
                  : connected
                    ? "Connected — events sync both ways"
                    : "Not connected"}
              </p>
            </div>

            {connected ? (
              <button
                className="btn btn-secondary"
                type="button"
                onClick={handleDisconnect}
                disabled={isWorking}
              >
                {isWorking ? "Disconnecting…" : "Disconnect"}
              </button>
            ) : (
              <button
                className="btn btn-primary"
                type="button"
                onClick={handleConnect}
                disabled={isWorking || connected === null}
              >
                {isWorking ? "Opening Google…" : "Connect"}
              </button>
            )}
          </div>
        </SettingsSection>

        <SettingsSection title="Account">
          <div className="account">
            <div className="account-info">
              <p className="integration-name">{user?.name ?? "—"}</p>
              <p className="integration-status">
                {[user?.email, user?.timezone].filter(Boolean).join(" · ")}
              </p>
            </div>
            <button className="btn btn-secondary" type="button" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </SettingsSection>
      </div>
    </main>
  );
}
