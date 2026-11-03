import { useState } from "react";

/** A password field with a show/hide toggle. */
export default function PasswordInput({ id, value, onChange, autoComplete, minLength, describedBy }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="password">
      <input
        className="input input-lg"
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        minLength={minLength}
        aria-describedby={describedBy}
        required
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
