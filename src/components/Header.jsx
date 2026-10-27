export default function Header({ currentPage, onNavigate }) {
  return (
    <header className="header">
      <div className="brand">
        <a href="/" className="logo">
          K.
        </a>
        <span className="tagline">More with less</span>
      </div>

      <nav className="header-nav">
        <button
          type="button"
          className={currentPage === "inbox" ? "nav-link active" : "nav-link"}
          aria-current={currentPage === "inbox" ? "page" : undefined}
          onClick={() => onNavigate("inbox")}
        >
          Inbox
        </button>

        <button
          type="button"
          className={currentPage === "calendar" ? "nav-link active" : "nav-link"}
          aria-current={currentPage === "calendar" ? "page" : undefined}
          onClick={() => onNavigate("calendar")}
        >
          Calendar
        </button>
      </nav>
    </header>
  );
}
