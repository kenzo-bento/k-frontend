import { CalendarIcon, InboxIcon, LogOutIcon, SettingsIcon } from "./icons";

const NAV = [
  { page: "inbox", label: "Inbox", Icon: InboxIcon },
  { page: "calendar", label: "Calendar", Icon: CalendarIcon },
  { page: "settings", label: "Settings", Icon: SettingsIcon },
];

export default function Sidebar({ currentPage, onNavigate, user, onSignOut }) {
  const initial = user?.name?.[0]?.toUpperCase() ?? "·";

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-label="K.">
          K
        </span>
      </div>

      <nav className="sidebar-nav" aria-label="Main">
        {NAV.map(({ page, label, Icon }) => (
          <a
            key={page}
            href={page === "inbox" ? "/" : `/${page}`}
            className="nav-item"
            aria-current={currentPage === page ? "page" : undefined}
            onClick={(event) => {
              event.preventDefault();
              onNavigate(page);
            }}
          >
            <Icon />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">
            {initial}
          </span>
          <span className="sidebar-user-text">
            <span className="sidebar-user-name">{user?.name ?? "Signed in"}</span>
            {user?.email && <span className="sidebar-user-email">{user.email}</span>}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon btn-sm"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOutIcon />
        </button>
      </div>
    </aside>
  );
}
