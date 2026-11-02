import { lazy, Suspense, useEffect, useState } from "react";
import LoginPage from "./pages/LoginPage";
import InboxPage from "./pages/InboxPage";
import OnboardingPage from "./pages/OnboardingPage";
import ConnectCalendarPage from "./pages/ConnectCalendarPage";
import SettingsPage from "./pages/SettingsPage";
import Sidebar from "./components/Sidebar";
import { get_me, login, register } from "./components/services/auth";
import { get_profile } from "./components/services/profile";
import "./App.css";

// FullCalendar is most of the bundle; load it when the calendar is opened.
const CalendarPage = lazy(() => import("./pages/CalendarPage"));

// Connecting Google Calendar leaves the app for Google's consent screen, so
// the token has to outlive a full page load. sessionStorage survives that
// round trip in the same tab without keeping the user signed in forever.
const TOKEN_KEY = "k_token";

function readStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function storeToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be blocked; the session then just won't survive a reload.
  }
}

// Pages live at real paths so a reload keeps the page. The Google callback
// returns to /settings.
const PATHS = { inbox: "/", calendar: "/calendar", settings: "/settings" };

function pageFromPath(pathname) {
  return Object.keys(PATHS).find((page) => PATHS[page] === pathname) ?? "inbox";
}

function Splash() {
  return (
    <main className="splash" aria-busy="true">
      <span className="brand-mark" aria-label="K.">K</span>
      <span className="spinner" />
    </main>
  );
}

function App() {
  const [token, setTokenState] = useState(readStoredToken);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(() => pageFromPath(window.location.pathname));
  const [profileStatus, setProfileStatus] = useState("checking");
  const [user, setUser] = useState(null);

  function setToken(value) {
    storeToken(value);
    setTokenState(value);
  }

  useEffect(() => {
    function handlePopState() {
      setCurrentPage(pageFromPath(window.location.pathname));
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function navigate(page) {
    if (page === currentPage) return;
    window.history.pushState(null, "", PATHS[page]);
    setCurrentPage(page);
  }

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function loadProfile() {
      try {
        await get_profile({ token });
        if (!cancelled) setProfileStatus("ready");
      } catch (err) {
        // 404 means the user signed up but never finished onboarding. Any
        // other failure should not trap them on a blank setup screen.
        if (cancelled) return;

        // A stored token may have expired since it was saved.
        if (err.status === 401) {
          setToken(null);
          return;
        }

        setProfileStatus(err.status === 404 ? "needs-onboarding" : "ready");
      }
    }

    async function loadUser() {
      try {
        const data = await get_me({ token });
        if (!cancelled) setUser(data);
      } catch {
        // The sidebar falls back to a generic label.
      }
    }

    loadProfile();
    loadUser();

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleLogin(username, password) {
    try {
      setError("");

      const data = await login(username, password);
      setProfileStatus("checking");
      setToken(data.access_token);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRegister(userData) {
    // Let RegisterForm surface the error itself, so rethrow it.
    await register(userData);

    // Sign the new account in straight away so onboarding follows sign up.
    const data = await login(userData.username, userData.password);
    setProfileStatus("checking");
    setToken(data.access_token);
  }

  function handleSignOut() {
    setToken(null);
    setUser(null);
    setProfileStatus("checking");
    window.history.pushState(null, "", "/");
    setCurrentPage("inbox");
  }

  if (!token) {
    return <LoginPage onLogin={handleLogin} onRegister={handleRegister} error={error} />;
  }

  if (profileStatus === "checking") {
    return <Splash />;
  }

  if (profileStatus === "needs-onboarding") {
    return (
      <OnboardingPage
        token={token}
        onComplete={() => setProfileStatus("connect-calendar")}
      />
    );
  }

  if (profileStatus === "connect-calendar") {
    return (
      <ConnectCalendarPage
        token={token}
        onSkip={() => setProfileStatus("ready")}
      />
    );
  }

  return (
    <div className="app">
      <Sidebar
        currentPage={currentPage}
        onNavigate={navigate}
        user={user}
        onSignOut={handleSignOut}
      />

      <div className="app-main">
        {currentPage === "settings" ? (
          <SettingsPage token={token} user={user} onSignOut={handleSignOut} />
        ) : currentPage === "calendar" ? (
          <Suspense fallback={<Splash />}>
            <CalendarPage token={token} />
          </Suspense>
        ) : (
          <InboxPage token={token} />
        )}
      </div>
    </div>
  );
}

export default App;
