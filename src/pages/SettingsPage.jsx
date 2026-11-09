import { useEffect, useRef, useState } from "react";
import { get_google_status, disconnect_google, start_google_connect } from "../components/services/google";
import { get_profile, update_profile } from "../components/services/profile";
import RoutineFields, { RoutineNotes } from "../components/routine/RoutineFields";
import { Spinner } from "../components/ui/controls";
import Dialog from "../components/ui/Dialog";
import PasswordInput from "../components/PasswordInput";
import { delete_account, update_timezone } from "../components/services/auth";
import { forget_memory, list_memories } from "../components/services/memory";
import { allTimeZones, deviceTimeZone, sameZone, zoneCity } from "../lib/timezone";
import { useToast } from "../components/ui/Toast";
import { BellIcon, GoogleIcon } from "../components/icons";
import { useSession } from "../state/session";
import { logoutAll } from "../lib/api";
import {
  disableReminders,
  enableReminders,
  isRegisteredHere,
  reminderPermission,
  reminderSupport,
} from "../lib/notifications";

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
  access_denied: "Google Calendar wasn't connected because access was declined.",
};

// The backend callback lands on /settings?google_connected=...; turn that into
// a one-off notice.
function readCallbackNotice() {
  const params = new URLSearchParams(window.location.search);
  const connected = params.get("google_connected");

  if (connected === "true") return { type: "success", message: "Google Calendar connected." };
  if (connected === "false") {
    return {
      type: "error",
      message: FAILURE_MESSAGES[params.get("reason")] ?? "Google Calendar couldn't be connected. Try again.",
    };
  }
  return null;
}

const SECTIONS = [
  { id: "set-routine", label: "Your day" },
  { id: "set-notes", label: "Preferences" },
  { id: "set-reminders", label: "Reminders" },
  { id: "set-google", label: "Google Calendar" },
  { id: "set-learned", label: "What K. learned" },
  { id: "set-account", label: "Account" },
];

/** In-page navigation between the sections, following the scroll. */
function SettingsNav() {
  const [active, setActive] = useState(SECTIONS[0].id);
  const navRef = useRef(null);
  // After a click, the clicked section stays current until scrolling stops.
  const pinnedUntil = useRef(0);

  useEffect(() => {
    function update() {
      if (Date.now() < pinnedUntil.current) return;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) {
        setActive(SECTIONS[SECTIONS.length - 1].id);
        return;
      }
      // The last section whose top has passed the upper part of the screen.
      const line = window.innerHeight * 0.3;
      let current = SECTIONS[0].id;
      SECTIONS.forEach(({ id }) => {
        const section = document.getElementById(id)?.closest("section");
        if (section && section.getBoundingClientRect().top <= line) current = id;
      });
      setActive(current);
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  // Keep the current tab in view in the phone strip.
  useEffect(() => {
    navRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <nav className="set-nav" aria-label="Settings sections" ref={navRef}>
      {SECTIONS.map(({ id, label }) => (
        <a
          key={id}
          href={`#${id}`}
          className="set-nav-link"
          aria-current={active === id ? "true" : undefined}
          onClick={(event) => {
            event.preventDefault();
            setActive(id);
            pinnedUntil.current = Date.now() + 900;
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            document.getElementById(id)?.closest("section")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
          }}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

function Section({ id, title, description, children }) {
  return (
    <section className="set-section" aria-labelledby={id}>
      <div className="set-intro">
        <h2 id={id}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      <div className="set-body">{children}</div>
    </section>
  );
}

const MEMORY_KINDS = {
  explicit_preference: "You said",
  inferred_preference: "K. noticed",
  behavioral_observation: "K. noticed",
  duration_observation: "How long things take",
  temporary_circumstance: "For now",
};

function memoryMeta(memory) {
  const parts = [MEMORY_KINDS[memory.memory_type] ?? "K. noticed"];
  const scope = memory.scope?.activity ?? memory.scope?.category;
  if (scope) parts.push(scope);
  if (memory.status === "disputed") parts.push("unsure now");
  else if (memory.memory_type !== "explicit_preference") {
    parts.push(memory.confidence >= 0.8 ? "sure" : memory.confidence >= 0.5 ? "likely" : "a hunch so far");
  }
  if (memory.expires_at) {
    parts.push(`until ${new Date(memory.expires_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`);
  }
  return parts.join(" · ");
}

/** What K. has learned from the user's notes, which they can make it forget. */
function LearnedMemories() {
  const toast = useToast();
  const [memories, setMemories] = useState(null);
  const [error, setError] = useState("");
  const [forgetting, setForgetting] = useState(null);

  useEffect(() => {
    let cancelled = false;
    list_memories().then(
      (data) => !cancelled && setMemories(data),
      (err) => !cancelled && setError(err.message)
    );
    return () => {
      cancelled = true;
    };
  }, []);

  async function forget(memory) {
    setForgetting(memory.id);
    try {
      await forget_memory({ id: memory.id });
      setMemories((current) => current.filter((m) => m.id !== memory.id));
      toast.success("K. forgot that");
    } catch (err) {
      toast.error(err.message || "That couldn't be forgotten. Try again.");
    } finally {
      setForgetting(null);
    }
  }

  if (error) {
    return (
      <p className="notice notice-error" role="alert">
        {error}
      </p>
    );
  }
  if (memories === null) return <p className="set-learned-empty">Loading…</p>;
  if (memories.length === 0) {
    return (
      <p className="set-learned-empty">
        Nothing yet. After a task, open it and tell K. how it went; what it learns shows up here.
      </p>
    );
  }
  return (
    <ul className="set-learned">
      {memories.map((memory) => (
        <li key={memory.id} className={memory.status === "disputed" ? "is-disputed" : undefined}>
          <div className="set-learned-text">
            <p>{memory.memory_text}</p>
            <p className="set-learned-meta">{memoryMeta(memory)}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => forget(memory)}
            disabled={forgetting === memory.id}
            aria-label={`Forget: ${memory.memory_text}`}
          >
            {forgetting === memory.id ? <Spinner small /> : "Forget"}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The time zone K. plans in: a picker, and a shortcut to this device's. */
function TimezoneField({ user, onChange }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const zones = allTimeZones();
  const current = user?.timezone ?? "";
  const device = deviceTimeZone();
  const options = zones.includes(current) || !current ? zones : [current, ...zones];

  async function change(timezone) {
    if (!timezone || timezone === current) return;
    setBusy(true);
    try {
      onChange?.(await update_timezone(timezone));
      toast.success(`K. now plans in ${zoneCity(timezone)} time`);
    } catch (err) {
      toast.error(err.message || "Your time zone couldn't be changed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!user) return "—";

  return (
    <span className="set-timezone">
      {options.length > 0 ? (
        <select
          className="select"
          aria-label="Time zone"
          value={current}
          disabled={busy}
          onChange={(event) => change(event.target.value)}
        >
          {options.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      ) : (
        current
      )}
      {device && !sameZone(device, current) && (
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => change(device)}>
          {busy && <Spinner small />}
          Use this device&rsquo;s ({zoneCity(device)})
        </button>
      )}
    </span>
  );
}

const DELETE_EXPLAINED =
  "This permanently deletes your account and everything in it: your tasks, weekly series, all-day items, projects and routine. Google Calendar is disconnected, and events K. already put there stay in your calendar.";

/** Delete the account, after the user confirms with their password. */
function DeleteAccount({ onDeleted }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  function close() {
    if (isDeleting) return;
    setOpen(false);
    setPassword("");
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!password || isDeleting) return;
    setIsDeleting(true);
    setError("");
    try {
      await delete_account({ password });
      toast.success("Account deleted");
      await onDeleted();
    } catch (err) {
      setError(err.status === 403 ? "That password isn't right. Try again." : err.message || "Your account couldn't be deleted. Try again.");
      setIsDeleting(false);
    }
  }

  return (
    <div className="set-danger">
      <h3 className="set-danger-title">Delete account</h3>
      <p className="set-danger-text">{DELETE_EXPLAINED} This can't be undone.</p>
      <button className="btn btn-danger-ghost" type="button" onClick={() => setOpen(true)}>
        Delete account
      </button>

      {open && (
        <Dialog
          title="Delete your account?"
          onClose={close}
          width={460}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={close} disabled={isDeleting}>
                Cancel
              </button>
              <span className="spacer" />
              <button
                type="submit"
                form="delete-account-form"
                className="btn btn-danger"
                disabled={!password || isDeleting}
              >
                {isDeleting && <Spinner small />}
                {isDeleting ? "Deleting…" : "Delete account"}
              </button>
            </>
          }
        >
          <form id="delete-account-form" className="set-danger-form" onSubmit={handleSubmit}>
            <p className="dialog-text">{DELETE_EXPLAINED} You can't undo this.</p>
            <div className="field">
              <label className="field-label" htmlFor="delete-account-password">
                Enter your password to confirm
              </label>
              <PasswordInput
                id="delete-account-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                autoComplete="current-password"
                describedBy={error ? "delete-account-error" : undefined}
              />
              {error && (
                <p id="delete-account-error" className="field-error" role="alert">
                  {error}
                </p>
              )}
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

/**
 * Reminders on this device. The only place K. asks the system for
 * notification permission: when the user turns reminders on.
 */
function ReminderSettings() {
  const toast = useToast();
  const support = reminderSupport();
  const [permission, setPermission] = useState(null);
  const [registered, setRegistered] = useState(isRegisteredHere);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    function refresh() {
      setRegistered(isRegisteredHere());
      reminderPermission().then((value) => !cancelled && setPermission(value), () => !cancelled && setPermission("denied"));
    }
    refresh();
    // The quiet re-registration after sign-in may finish after this renders.
    window.addEventListener("k:reminders-changed", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("k:reminders-changed", refresh);
    };
  }, []);

  async function turnOn() {
    setError("");
    setIsWorking(true);
    try {
      const on = await enableReminders();
      setPermission(await reminderPermission());
      setRegistered(on && isRegisteredHere());
      if (on) toast.success("Reminders on");
    } catch (err) {
      setError(err.message || "Turning on reminders failed. Try again in a moment.");
    } finally {
      setIsWorking(false);
    }
  }

  async function turnOff() {
    setIsWorking(true);
    await disableReminders();
    setRegistered(false);
    setIsWorking(false);
    toast.success("Reminders off on this device");
  }

  if (support === "home-screen") {
    return (
      <p className="notice notice-info">
        On iPhone and iPad, reminders work when K. is on your Home Screen: tap Share, then Add to Home Screen, and open
        K. from there.
      </p>
    );
  }
  if (support === "unsupported") {
    return <p className="notice notice-info">This browser can't show reminders. Try K. in another browser or the iOS app.</p>;
  }

  const on = registered && permission === "granted";
  const blocked = permission === "denied";

  return (
    <>
      <div className="set-row">
        <span className="set-row-icon">
          <BellIcon size={18} />
        </span>
        <div className="set-row-text">
          <p className="set-row-title">{support === "native" ? "This iPhone" : "This browser"}</p>
          <p className="set-row-sub">
            <span className={`status-dot${on ? " is-on" : ""}`} aria-hidden="true" />
            {permission === null ? "Checking…" : on ? "Reminders on" : blocked ? "Notifications blocked" : "Reminders off"}
          </p>
        </div>
        {on ? (
          <button className="btn btn-secondary" type="button" onClick={turnOff} disabled={isWorking}>
            Turn off
          </button>
        ) : (
          !blocked &&
          permission !== null && (
            <button className="btn btn-primary" type="button" onClick={turnOn} disabled={isWorking}>
              {isWorking && <Spinner small />}
              {isWorking ? "Turning on…" : "Turn on"}
            </button>
          )
        )}
      </div>
      {blocked && (
        <p className="notice notice-info">
          {support === "native"
            ? "Notifications for K. are off in iOS. Turn them on in Settings › K. › Notifications, then come back here."
            : "Notifications for K. are blocked in this browser. Allow them in the site settings, then come back here."}
        </p>
      )}
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function RoutineSkeleton() {
  return (
    <div className="set-skeleton" aria-busy="true" aria-label="Loading your routine">
      <div className="skeleton" style={{ height: 28 }} />
      <div className="skeleton" style={{ height: 36 }} />
      <div className="skeleton" style={{ height: 36, width: "70%" }} />
    </div>
  );
}

export default function SettingsPage({ user, onSignOut, onUserChange }) {
  const toast = useToast();
  const { setProfile: setSessionProfile } = useSession();
  const [callbackNotice, setCallbackNotice] = useState(readCallbackNotice);
  const [connected, setConnected] = useState(null);
  const [googleError, setGoogleError] = useState("");
  const [isWorking, setIsWorking] = useState(false);
  // savedProfile is what the server has; profile is the form being edited.
  const [savedProfile, setSavedProfile] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [signOutAllError, setSignOutAllError] = useState("");
  const [isSigningOutAll, setIsSigningOutAll] = useState(false);

  useEffect(() => {
    // Drop the callback params so a refresh doesn't repeat the notice.
    if (window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      try {
        const data = await get_google_status();
        if (!cancelled) setConnected(data.connected);
      } catch (err) {
        if (!cancelled) setGoogleError(err.message);
      }
    }

    loadStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      try {
        const data = toFormProfile(await get_profile());
        if (cancelled) return;
        setSavedProfile(data);
        setProfile(data);
      } catch (err) {
        if (!cancelled) setProfileError(err.message);
      }
    }

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  function change(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  async function handleProfileSave(event) {
    event.preventDefault();
    setProfileError("");
    setIsSaving(true);

    try {
      const saved = await update_profile({
        profile: { ...profile, focus_length: Number(profile.focus_length), routine: profile.routine.trim() || null },
      });
      const data = toFormProfile(saved);
      setSavedProfile(data);
      setProfile(data);
      setSessionProfile?.(saved);
      toast.success("Routine saved");
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setIsSaving(false);
    }
  }

  const isProfileDirty = profile !== null && savedProfile !== null && !isSameProfile(profile, savedProfile);

  async function handleConnect() {
    setGoogleError("");
    setCallbackNotice(null);
    setIsWorking(true);

    try {
      const outcome = await start_google_connect();
      // In the browser the page has left for Google; nothing more to do.
      if (outcome === undefined) return;
      // In the iPhone app the page stays: true when connected, false when
      // the sign-in sheet was closed.
      if (outcome) {
        setConnected(true);
        setCallbackNotice({ type: "success", message: "Google Calendar connected." });
      }
      setIsWorking(false);
    } catch (err) {
      setGoogleError(err.message);
      setIsWorking(false);
    }
  }

  async function handleDisconnect() {
    setGoogleError("");
    setCallbackNotice(null);
    setIsWorking(true);

    try {
      await disconnect_google();
      setConnected(false);
      toast.success("Google Calendar disconnected");
    } catch (err) {
      setGoogleError(err.message);
    } finally {
      setIsWorking(false);
    }
  }

  async function handleSignOutAll() {
    setSignOutAllError("");
    setIsSigningOutAll(true);
    try {
      // Ends the session here too; App shows the login form.
      await logoutAll();
    } catch (err) {
      setSignOutAllError(err.message);
      setIsSigningOutAll(false);
    }
  }

  return (
    <main className="page settings">
      <header className="settings-head">
        <h1 className="page-title display">Settings</h1>
      </header>

      <SettingsNav />

      <div className="settings-content">

        <form className="set-form" onSubmit={handleProfileSave}>
          <Section
            id="set-routine"
            title="Your day"
            description="K. plans around these. Changes apply to future plans, not to tasks already scheduled."
          >
            {profile === null ? (
              profileError ? (
                <p className="notice notice-error" role="alert">
                  {profileError}
                </p>
              ) : (
                <RoutineSkeleton />
              )
            ) : (
              <RoutineFields profile={profile} onChange={change} idPrefix="settings" />
            )}
          </Section>

          <Section
            id="set-notes"
            title="Preferences"
            description="Classes, habits and rules of thumb, written the way you'd tell a friend."
          >
            {profile === null ? (
              <div className="skeleton" style={{ height: 96 }} />
            ) : (
              <RoutineNotes value={profile.routine} onChange={(value) => change("routine", value)} id="settings-notes" />
            )}
          </Section>

          {profile !== null && (
            <div className={`savebar${isProfileDirty || isSaving ? " is-visible" : ""}`} aria-hidden={!isProfileDirty && !isSaving}>
              <p className="savebar-text">{profileError ? profileError : "You have unsaved changes."}</p>
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => setProfile(savedProfile)}
                disabled={!isProfileDirty || isSaving}
                tabIndex={isProfileDirty ? 0 : -1}
              >
                Discard
              </button>
              <button className="btn btn-primary" type="submit" disabled={!isProfileDirty || isSaving} tabIndex={isProfileDirty ? 0 : -1}>
                {isSaving && <Spinner small />}
                {isSaving ? "Saving…" : "Save changes"}
              </button>
            </div>
          )}
        </form>

        <Section
          id="set-reminders"
          title="Reminders"
          description="K. reminds you before each task, 15 minutes before unless you change it on the task. Turn reminders on for each phone or browser you use."
        >
          <ReminderSettings />
        </Section>

        <Section
          id="set-google"
          title="Google Calendar"
          description="Existing events become fixed commitments, and what K. plans shows up in Google Calendar."
        >
          {callbackNotice && (
            <p className={`notice notice-${callbackNotice.type}`} role={callbackNotice.type === "error" ? "alert" : "status"}>
              {callbackNotice.message}
            </p>
          )}
          <div className="set-row">
            <span className="set-row-icon">
              <GoogleIcon size={18} />
            </span>
            <div className="set-row-text">
              <p className="set-row-title">Google Calendar</p>
              <p className="set-row-sub">
                <span className={`status-dot${connected ? " is-on" : ""}`} aria-hidden="true" />
                {connected === null ? (googleError ? "Status unavailable" : "Checking…") : connected ? "Connected, syncing both ways" : "Not connected"}
              </p>
            </div>
            {connected ? (
              <button className="btn btn-secondary" type="button" onClick={handleDisconnect} disabled={isWorking}>
                {isWorking && <Spinner small />}
                {isWorking ? "Disconnecting…" : "Disconnect"}
              </button>
            ) : (
              <button className="btn btn-primary" type="button" onClick={handleConnect} disabled={isWorking || connected === null}>
                {isWorking && <Spinner small />}
                {isWorking ? "Opening Google…" : "Connect"}
              </button>
            )}
          </div>
          {googleError && (
            <p className="notice notice-error" role="alert">
              {googleError}
            </p>
          )}
        </Section>

        <Section
          id="set-learned"
          title="What K. has learned"
          description="From the notes you leave on tasks. K. treats what you said as your rules and what it noticed as hints. Forget anything that isn't right."
        >
          <LearnedMemories />
        </Section>

        <Section id="set-account" title="Account">
          <dl className="set-account">
            <div>
              <dt>Name</dt>
              <dd>{user?.name ?? "—"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user?.email ?? "—"}</dd>
            </div>
            <div>
              <dt>Time zone</dt>
              <dd>
                <TimezoneField user={user} onChange={onUserChange} />
              </dd>
            </div>
          </dl>
          <div className="set-actions">
            <button className="btn btn-secondary" type="button" onClick={onSignOut}>
              Sign out
            </button>
            <button className="btn btn-danger-ghost" type="button" disabled={isSigningOutAll} onClick={handleSignOutAll}>
              {isSigningOutAll && <Spinner small />}
              {isSigningOutAll ? "Signing out…" : "Sign out on every device"}
            </button>
          </div>
          {signOutAllError && (
            <p className="notice notice-error" role="alert">
              {signOutAllError}
            </p>
          )}
          <DeleteAccount onDeleted={onSignOut} />
        </Section>
      </div>
    </main>
  );
}
