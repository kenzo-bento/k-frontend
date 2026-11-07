import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import LoginPage from "./pages/LoginPage";
import InboxPage from "./pages/InboxPage";
import OnboardingPage from "./pages/OnboardingPage";
import ConnectCalendarPage from "./pages/ConnectCalendarPage";
import SettingsPage from "./pages/SettingsPage";
import AppShell from "./components/shell/AppShell";
import ComposerDialog from "./components/composer/ComposerDialog";
import { BrandMark } from "./components/ui/controls";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import TimezoneBanner from "./components/shell/TimezoneBanner";
import { ToastProvider, useToast } from "./components/ui/Toast";
import { PlannerProvider } from "./state/planner";
import { SessionContext } from "./state/session";
import { get_me, register } from "./components/services/auth";
import { get_profile } from "./components/services/profile";
import { login, logout, onAuthChange, resumeSession } from "./lib/api";
import { disableReminders, openReminderUrl, refreshRegistration } from "./lib/notifications";

// FullCalendar is most of the bundle; load it when the calendar is opened.
const CalendarPage = lazy(() => import("./pages/CalendarPage"));

// Pages live at real paths so a reload keeps the page. The Google callback
// returns to /settings.
const PATHS = { inbox: "/", calendar: "/calendar", settings: "/settings" };
const TITLES = { inbox: "Inbox", calendar: "Calendar", settings: "Settings" };

function pageFromPath(pathname) {
  return Object.keys(PATHS).find((page) => PATHS[page] === pathname) ?? "inbox";
}

function Splash() {
  return (
    <main className="splash" aria-busy="true" aria-label="Loading K.">
      <BrandMark large />
    </main>
  );
}

// The backend couldn't be reached while resuming the session (it may still
// be waking up). The refresh cookie may well be valid, so don't send the
// user to the login form for it.
function Unreachable({ onRetry }) {
  return (
    <main className="splash">
      <BrandMark large />
      <p className="splash-message">K. isn't answering right now. It may be starting up; try again in a moment.</p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        Try again
      </button>
    </main>
  );
}

/** A reminder that arrives while K. is open in the iOS app (main.jsx). */
function ReminderToasts() {
  const toast = useToast();
  useEffect(() => {
    function show(event) {
      const { body, url } = event.detail ?? {};
      if (!body) return;
      toast.info(body, url ? { label: "View", onClick: () => openReminderUrl(url) } : null);
    }
    window.addEventListener("k:reminder", show);
    return () => window.removeEventListener("k:reminder", show);
  }, [toast]);
  return null;
}

function PageFallback() {
  return (
    <div className="page-fallback" aria-busy="true" aria-label="Loading">
      <span className="spinner" />
    </div>
  );
}

function App() {
  // "checking" while resuming the session from the refresh cookie, then
  // "signed-in" or "signed-out"; "unreachable" if the backend didn't answer.
  const [authState, setAuthState] = useState("checking");
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(() => pageFromPath(window.location.pathname));
  const [profileStatus, setProfileStatus] = useState("checking");
  const [profile, setProfile] = useState(null);
  const [user, setUser] = useState(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const inboxComposer = useRef(null);

  // Resume the session once at start: after a reload, a new tab, or the
  // return from Google's consent screen, the refresh cookie signs the user
  // back in. Any later sign-out (here, in another tab, or a refresh that
  // fails) arrives through onAuthChange.
  function checkSession() {
    return resumeSession().then(
      (signedIn) => setAuthState(signedIn ? "signed-in" : "signed-out"),
      () => setAuthState("unreachable")
    );
  }

  function retry() {
    setAuthState("checking");
    checkSession();
  }

  useEffect(() => {
    const unsubscribe = onAuthChange((signedIn) => {
      if (signedIn) {
        setAuthState("signed-in");
        return;
      }
      setAuthState("signed-out");
      setUser(null);
      setProfile(null);
      setProfileStatus("checking");
      setComposerOpen(false);
    });
    checkSession();
    return unsubscribe;
  }, []);

  useEffect(() => {
    function handlePopState() {
      setCurrentPage(pageFromPath(window.location.pathname));
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    document.title = authState === "signed-in" && profileStatus === "ready" ? `${TITLES[currentPage]} · K.` : "K.";
  }, [authState, profileStatus, currentPage]);

  const navigate = useCallback(
    (page) => {
      if (page === currentPage) return;
      window.history.pushState(null, "", PATHS[page]);
      setCurrentPage(page);
      window.scrollTo(0, 0);
    },
    [currentPage]
  );

  // On the Inbox the composer is already on the page; elsewhere it opens
  // in a dialog.
  const openComposer = useCallback(() => {
    if (currentPage === "inbox" && inboxComposer.current) {
      inboxComposer.current.focus();
      return;
    }
    setComposerOpen(true);
  }, [currentPage]);

  useEffect(() => {
    if (authState !== "signed-in") return;

    let cancelled = false;

    async function loadProfile() {
      try {
        const data = await get_profile();
        if (cancelled) return;
        setProfile(data);
        setProfileStatus("ready");
      } catch (err) {
        // 404 means the user signed up but never finished onboarding. Any
        // other failure should not trap them on a blank setup screen.
        if (cancelled) return;

        // The session ended; onAuthChange shows the login form.
        if (err.status === 401) return;

        setProfileStatus(err.status === 404 ? "needs-onboarding" : "ready");
      }
    }

    async function loadUser() {
      try {
        const data = await get_me();
        if (!cancelled) setUser(data);
      } catch {
        // The account menu falls back to a generic label.
      }
    }

    loadProfile();
    loadUser();
    // If this device already allows notifications, re-register it for
    // whoever just signed in (a token may have changed). Never prompts.
    refreshRegistration();

    return () => {
      cancelled = true;
    };
  }, [authState]);

  async function handleLogin(username, password, rememberMe) {
    try {
      setError("");
      setProfileStatus("checking");
      await login(username, password, rememberMe);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRegister(userData) {
    // Let RegisterForm surface the error itself, so rethrow it.
    await register(userData);

    // Sign the new account in straight away so onboarding follows sign up.
    setProfileStatus("checking");
    await login(userData.username, userData.password, true);
  }

  const handleSignOut = useCallback(async () => {
    window.history.pushState(null, "", "/");
    setCurrentPage("inbox");
    // While still signed in: this device stops getting this account's
    // reminders. Permission stays, so the next sign-in re-registers quietly.
    await disableReminders().catch(() => {});
    await logout().catch(() => {});
  }, []);

  const session = useMemo(
    () => ({ user, profile, setProfile, signOut: handleSignOut, navigate, openComposer }),
    [user, profile, handleSignOut, navigate, openComposer]
  );

  if (authState === "checking") {
    return <Splash />;
  }

  if (authState === "unreachable") {
    return <Unreachable onRetry={retry} />;
  }

  if (authState !== "signed-in") {
    return <LoginPage onLogin={handleLogin} onRegister={handleRegister} error={error} />;
  }

  if (profileStatus === "checking") {
    return <Splash />;
  }

  if (profileStatus === "needs-onboarding") {
    return (
      <OnboardingPage
        onComplete={(data) => {
          if (data?.wake_time) setProfile(data);
          setProfileStatus("connect-calendar");
        }}
      />
    );
  }

  if (profileStatus === "connect-calendar") {
    return <ConnectCalendarPage onSkip={() => setProfileStatus("ready")} />;
  }

  return (
    <SessionContext.Provider value={session}>
      <ToastProvider>
        <ReminderToasts />
        <PlannerProvider>
          <AppShell
            currentPage={currentPage}
            onNavigate={navigate}
            user={user}
            onSignOut={handleSignOut}
            onCompose={openComposer}
          >
            <TimezoneBanner user={user} onChange={setUser} />
            {/* Keyed by page: moving to another page clears a crash. */}
            <ErrorBoundary key={currentPage} onReset={currentPage === "inbox" ? undefined : () => navigate("inbox")}>
              {currentPage === "settings" ? (
                <SettingsPage user={user} onSignOut={handleSignOut} onUserChange={setUser} />
              ) : currentPage === "calendar" ? (
                <Suspense fallback={<PageFallback />}>
                  <CalendarPage />
                </Suspense>
              ) : (
                <InboxPage composerRef={inboxComposer} />
              )}
            </ErrorBoundary>
          </AppShell>

          {composerOpen && (
            <ComposerDialog
              onClose={() => setComposerOpen(false)}
              onViewCalendar={currentPage === "calendar" ? undefined : () => navigate("calendar")}
            />
          )}
        </PlannerProvider>
      </ToastProvider>
    </SessionContext.Provider>
  );
}

export default App;
