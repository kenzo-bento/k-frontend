import { useState } from "react";
import { start_google_connect } from "../components/services/google";
import AuthLayout from "../components/AuthLayout";
import { GoogleIcon } from "../components/icons";

export default function ConnectCalendarPage({ token, onSkip }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleConnect() {
    setError("");
    setIsLoading(true);

    try {
      // Leaves the app on success, so loading is only reset on failure.
      await start_google_connect({ token });
    } catch (err) {
      setError(err.message || "Could not connect Google Calendar.");
      setIsLoading(false);
    }
  }

  return (
    <AuthLayout
      step="Step 2 of 2"
      title="Connect your calendar"
      subtitle="K. plans around the events you already have, and puts what it plans on your calendar."
    >
      <div className="auth-form">
        <ul className="connect-points">
          <li>Your existing events are treated as fixed commitments.</li>
          <li>Tasks K. plans appear in Google Calendar, and edits sync back.</li>
          <li>Disconnect any time in Settings.</li>
        </ul>

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <button
          className="btn btn-secondary btn-lg btn-block"
          type="button"
          onClick={handleConnect}
          disabled={isLoading}
        >
          {isLoading ? <span className="spinner" /> : <GoogleIcon />}
          {isLoading ? "Opening Google…" : "Continue with Google Calendar"}
        </button>

        <button className="btn btn-ghost btn-block" type="button" onClick={onSkip} disabled={isLoading}>
          Skip for now
        </button>
      </div>
    </AuthLayout>
  );
}
