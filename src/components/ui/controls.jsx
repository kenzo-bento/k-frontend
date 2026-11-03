/* Small controls shared across pages. */

/** A row of mutually exclusive buttons. ``options`` is [{ value, label }]. */
export function Segmented({ options, value, onChange, label, labelledBy, size, block = false }) {
  return (
    <div
      className={["segmented", size === "sm" && "segmented-sm", block && "segmented-block"].filter(Boolean).join(" ")}
      role="group"
      aria-label={label}
      aria-labelledby={labelledBy}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, children, describedBy }) {
  return (
    <label className="switch">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={describedBy}
      />
      <span className="switch-track" aria-hidden="true" />
      {children}
    </label>
  );
}

export function Spinner({ small = false, label }) {
  return (
    <span
      className={`spinner${small ? " spinner-sm" : ""}`}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

export function BrandMark({ large = false }) {
  return (
    <span className={`brand${large ? " brand-lg" : ""}`} aria-label="K.">
      K<span className="brand-dot" aria-hidden="true" />
    </span>
  );
}

export function EmptyState({ title, children, actions }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <p className="empty-text">{children}</p>}
      {actions && <div className="empty-actions">{actions}</div>}
    </div>
  );
}
