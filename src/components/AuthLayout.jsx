import { BrandMark } from "./ui/controls";
import { LockIcon } from "./icons";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

// An illustration of what K. does, built from the app's own visual
// language. Positions are in hours from 8 AM.
const BLOCKS = [
  { day: 0, start: 1, len: 1.5, name: "Neuro review: lectures 1–4", cat: "work" },
  { day: 0, start: 4.5, len: 1, name: "Gym", cat: "personal" },
  { day: 1, start: 0, len: 2, name: "Bio lab", cat: "work", fixed: true },
  { day: 2, start: 2, len: 1.5, name: "Neuro review: lectures 5–8", cat: "work" },
  { day: 2, start: 5, len: 1, name: "Gym", cat: "personal" },
  { day: 3, start: 1, len: 2, name: "Practice exam", cat: "work" },
  { day: 4, start: 2, len: 2, name: "Neuroscience exam", cat: "work", fixed: true },
];

function PlanPreview() {
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview-say">
        <span className="preview-say-text display">I have a neuroscience exam next Friday</span>
        <span className="preview-caret" />
      </div>
      <div className="preview-week">
        {DAYS.map((day, index) => (
          <div key={day} className="preview-day">
            <span className="preview-dow">{day}</span>
            <div className="preview-lane">
              {BLOCKS.filter((block) => block.day === index).map((block, i) => (
                <span
                  key={block.name + i}
                  className={`preview-block preview-${block.cat}${block.fixed ? " is-fixed" : ""}`}
                  style={{
                    top: `${(block.start / 7) * 100}%`,
                    height: `${(block.len / 7) * 100}%`,
                    animationDelay: `${600 + BLOCKS.indexOf(block) * 140}ms`,
                  }}
                >
                  {block.fixed && <LockIcon size={9} />}
                  {block.name}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Sign-in, sign-up and setup: the form on paper, what K. does on ink. */
export default function AuthLayout({ title, subtitle, step, children, footer }) {
  return (
    <main className="auth">
      <div className="auth-form-side">
        <div className="auth-top">
          <BrandMark />
          {step && (
            <div className="auth-steps" aria-label={`Step ${step.current} of ${step.total}`}>
              {Array.from({ length: step.total }, (_, i) => (
                <span key={i} className={i < step.current ? "is-done" : undefined} />
              ))}
              <span className="auth-steps-text">
                Step {step.current} of {step.total}
              </span>
            </div>
          )}
        </div>

        <div className="auth-column">
          <h1 className="auth-title display">{title}</h1>
          {subtitle && <p className="auth-subtitle">{subtitle}</p>}
          <div className="auth-body">{children}</div>
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </div>

      <aside className="auth-art">
        <p className="auth-art-line display">Say what's coming up. K. finds the time.</p>
        <PlanPreview />
      </aside>
    </main>
  );
}
