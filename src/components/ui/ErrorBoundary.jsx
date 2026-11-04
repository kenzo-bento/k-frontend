import { Component } from "react";

/**
 * Catches a rendering error below it and shows a way out instead of an
 * empty page. Reporting happens at the root (main.jsx sends caught errors
 * to Sentry), so this only handles the screen.
 *
 * ``fullPage`` is for the outermost boundary, where nothing else is left
 * on screen; page boundaries sit inside the app frame, so navigation
 * still works.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className={`crash${this.props.fullPage ? " crash-full" : ""}`} role="alert">
        <p className="crash-title display">Something went wrong on this page.</p>
        <p className="crash-text">K. ran into an error showing this. Your plan is safe; reloading usually fixes it.</p>
        <div className="crash-actions">
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload
          </button>
          {this.props.onReset && (
            <button type="button" className="btn btn-secondary" onClick={this.props.onReset}>
              Go to Inbox
            </button>
          )}
        </div>
      </div>
    );
  }
}
