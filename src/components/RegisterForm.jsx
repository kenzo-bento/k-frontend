import { useState } from "react";
import PasswordInput from "./PasswordInput";
import { Spinner } from "./ui/controls";

function RegisterForm({ onRegister }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      // On success the app signs the new account in and moves on.
      await onRegister({ username, email, password, timezone });
    } catch (err) {
      setError(err.message || "The account couldn't be created.");
      setIsLoading(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <div className="field">
        <label className="field-label" htmlFor="username">
          Username
        </label>
        <input
          className="input input-lg"
          id="username"
          type="text"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          required
        />
      </div>

      <div className="field">
        <label className="field-label" htmlFor="email">
          Email
        </label>
        <input
          className="input input-lg"
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
      </div>

      <div className="field">
        <label className="field-label" htmlFor="password">
          Password
        </label>
        <PasswordInput
          id="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={8}
          describedBy="password-hint"
        />
        <p className="field-hint" id="password-hint">
          At least 8 characters.
        </p>
      </div>

      <p className="auth-note">
        Times are planned in <strong>{timezone}</strong>.
      </p>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={isLoading}>
        {isLoading && <Spinner small />}
        {isLoading ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}

export default RegisterForm;
