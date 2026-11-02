/** The signed-out and setup screens: a quiet, centred column. */
export default function AuthLayout({ title, subtitle, step, children, footer }) {
  return (
    <main className="auth">
      <div className="auth-top">
        <span className="brand-mark" aria-label="K.">
          K
        </span>
      </div>

      <div className="auth-column">
        {step && <p className="auth-step">{step}</p>}
        <h1 className="auth-title">{title}</h1>
        {subtitle && <p className="auth-subtitle">{subtitle}</p>}

        <div className="auth-body">{children}</div>

        {footer && <div className="auth-footer">{footer}</div>}
      </div>
    </main>
  );
}
