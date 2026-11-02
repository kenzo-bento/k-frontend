import { useState } from "react";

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
      setError(err.message || "Registration failed.");
      setIsLoading(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <div className="field">
        <label className="field-label" htmlFor="username">Username</label>
        <input
          className="input"
          id="username"
          type="text"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          autoFocus
          required
        />
      </div>

      <div className="field">
        <label className="field-label" htmlFor="email">Email</label>
        <input
          className="input"
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
      </div>

      <div className="field">
        <label className="field-label" htmlFor="password">Password</label>
        <input
          className="input"
          id="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />
        <p className="field-hint">At least 8 characters.</p>
      </div>

      <p className="field-hint">
        Times will be planned in <strong>{timezone}</strong>.
      </p>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={isLoading}>
        {isLoading && <span className="spinner" />}
        {isLoading ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}

export default RegisterForm;
