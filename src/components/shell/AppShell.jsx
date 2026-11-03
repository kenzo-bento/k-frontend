import { useEffect } from "react";
import Menu from "../ui/Menu";
import { BrandMark } from "../ui/controls";
import { CalendarIcon, InboxIcon, LogOutIcon, PenIcon, SettingsIcon } from "../icons";
import { usePlanner } from "../../state/planner";

// Primary destinations. Settings is secondary and lives with the account.
const PRIMARY = [
  { page: "inbox", label: "Inbox", href: "/", Icon: InboxIcon },
  { page: "calendar", label: "Calendar", href: "/calendar", Icon: CalendarIcon },
];
const SETTINGS = { page: "settings", label: "Settings", href: "/settings", Icon: SettingsIcon };

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

function NavLink({ item, current, onNavigate, className, tip }) {
  const { page, label, href, Icon } = item;
  return (
    <a
      href={href}
      className={className}
      aria-current={current === page ? "page" : undefined}
      data-tip={tip}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        onNavigate(page);
      }}
    >
      <Icon size={17} />
      <span className="nav-label">{label}</span>
    </a>
  );
}

/** The header's "Tell K." field: opens the composer, shows K. at work. */
function AskField({ onCompose }) {
  const { run } = usePlanner();

  return (
    <button type="button" className={`ask${run ? " is-busy" : ""}`} onClick={onCompose}>
      {run ? <span className="spinner spinner-sm" aria-hidden="true" /> : <PenIcon size={15} />}
      <span className="ask-text">
        {run ? (
          <>
            <span className="visually-hidden">K. is planning: </span>
            {run.prompt}
          </>
        ) : (
          <>
            Tell K. <span className="ask-text-more">what you need to do</span>
          </>
        )}
      </span>
      <span className="ask-kbd" aria-hidden="true">
        <span className="kbd">{isMac ? "⌘" : "Ctrl"}</span>
        <span className="kbd">K</span>
      </span>
    </button>
  );
}

function AccountMenu({ user, onNavigate, onSignOut }) {
  const initial = user?.name?.[0]?.toUpperCase() ?? "K";

  return (
    <Menu
      place="bottom-end"
      label="Account"
      trigger={(props) => (
        <button type="button" className="account-btn" {...props} aria-label={`Account: ${user?.name ?? "signed in"}`}>
          <span className="avatar" aria-hidden="true">
            {initial}
          </span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="menu-header">
            <p className="menu-header-name">{user?.name ?? "Signed in"}</p>
            {user?.email && <p className="menu-header-sub">{user.email}</p>}
          </div>
          <div className="menu-sep" />
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              close();
              onNavigate("settings");
            }}
          >
            <SettingsIcon />
            Settings
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              close();
              onSignOut();
            }}
          >
            <LogOutIcon />
            Sign out
          </button>
        </>
      )}
    </Menu>
  );
}

function TopBar({ currentPage, onNavigate, user, onSignOut, onCompose }) {
  return (
    <header className="topbar">
      <div className="topbar-start">
        <a
          href="/"
          className="topbar-brand"
          aria-label="K., go to Inbox"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("inbox");
          }}
        >
          <BrandMark />
        </a>
        <nav className="topnav" aria-label="Main">
          {PRIMARY.map((item) => (
            <NavLink key={item.page} item={item} current={currentPage} onNavigate={onNavigate} className="topnav-link" />
          ))}
        </nav>
      </div>

      <div className="topbar-center">
        <AskField onCompose={onCompose} />
      </div>

      <div className="topbar-end">
        <NavLink item={SETTINGS} current={currentPage} onNavigate={onNavigate} className="topnav-link topnav-settings" tip="Settings" />
        <AccountMenu user={user} onNavigate={onNavigate} onSignOut={onSignOut} />
      </div>
    </header>
  );
}

function TabBar({ currentPage, onNavigate, onCompose }) {
  const { run } = usePlanner();
  const [inbox, calendar] = PRIMARY;

  return (
    <nav className="tabbar" aria-label="Main">
      <NavLink item={inbox} current={currentPage} onNavigate={onNavigate} className="tab" />
      <NavLink item={calendar} current={currentPage} onNavigate={onNavigate} className="tab" />
      <button type="button" className="tab tab-compose" onClick={onCompose} aria-label="Tell K.">
        <span className="tab-compose-btn">
          {run ? <span className="spinner spinner-sm" aria-hidden="true" /> : <PenIcon size={18} />}
        </span>
        <span className="nav-label">Tell K.</span>
      </button>
      <NavLink item={SETTINGS} current={currentPage} onNavigate={onNavigate} className="tab" />
    </nav>
  );
}

/**
 * Every signed-in page sits in this frame: one slim bar across the top
 * (the tab bar on phones), the rest of the screen for the work, and
 * ⌘K / Ctrl+K to tell K. something from anywhere.
 */
export default function AppShell({ currentPage, onNavigate, user, onSignOut, onCompose, children }) {
  useEffect(() => {
    function handleKey(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onCompose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onCompose]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <TopBar currentPage={currentPage} onNavigate={onNavigate} user={user} onSignOut={onSignOut} onCompose={onCompose} />
      <div className="shell-main" id="main">
        {children}
      </div>
      <TabBar currentPage={currentPage} onNavigate={onNavigate} onCompose={onCompose} />
    </div>
  );
}
