import { useState } from "react";
import { start_google_connect } from "../components/services/google";
import AuthLayout from "../components/AuthLayout";
import { Spinner } from "../components/ui/controls";
import { GoogleIcon, LinkIcon, LockIcon, SettingsIcon } from "../components/icons";

const POINTS = [
  { Icon: LockIcon, text: "Events already on your calendar become fixed commitments K. plans around." },
  { Icon: LinkIcon, text: "What K. plans appears in Google Calendar, and edits there sync back." },
  { Icon: SettingsIcon, text: "Disconnect any time in Settings." },
];

export default function ConnectCalendarPage({ onSkip }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleConnect() {
    setError("");
    setIsLoading(true);

    try {
      // Leaves the app on success, so loading is only reset on failure.
      await start_google_connect();
    } catch (err) {
      setError(err.message || "Google Calendar couldn't be connected.");
      setIsLoading(false);
    }
  }

  return (
    <AuthLayout
      step={{ current: 2, total: 2 }}
      title="Connect your calendar"
      subtitle="K. plans around the events you already have, and puts what it plans on your calendar."
    >
      <div className="auth-form">
        <ul className="connect-points">
          {POINTS.map(({ Icon, text }) => (
            <li key={text}>
              <Icon size={16} />
              <span>{text}</span>
            </li>
          ))}
        </ul>

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn-secondary btn-lg btn-block" type="button" onClick={handleConnect} disabled={isLoading}>
          {isLoading ? <Spinner small /> : <GoogleIcon />}
          {isLoading ? "Opening Google…" : "Continue with Google Calendar"}
        </button>

        <button className="btn btn-ghost btn-block" type="button" onClick={onSkip} disabled={isLoading}>
          Skip for now
        </button>
      </div>
    </AuthLayout>
  );
}
