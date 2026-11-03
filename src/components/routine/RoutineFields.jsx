import { FOCUS_TIMES } from "../../data/focusTimes";
import { Segmented } from "../ui/controls";
import { MoonIcon, SunIcon } from "../icons";
import { clockMinutes, formatClock } from "../../lib/time";

const DAY = 24 * 60;
const FOCUS_LENGTHS = [25, 45, 60, 90];

// Roughly where each focus preference falls, for the picture only.
const FOCUS_WINDOWS = {
  mornings: [6 * 60, 12 * 60],
  afternoons: [12 * 60, 17 * 60],
  evenings: [17 * 60, 22 * 60],
};

const pct = (minutes) => `${(minutes / DAY) * 100}%`;

/** The routine as a 24-hour bar: asleep, awake, and best focus. */
export function DayBar({ wake, sleep, focus }) {
  if (!wake || !sleep) return null;
  const w = clockMinutes(wake);
  const s = clockMinutes(sleep);

  // Awake segments within [0, 24h).
  const awake = s > w ? [[w, s]] : [[w, DAY], [0, s]];
  const [fStart, fEnd] = FOCUS_WINDOWS[focus] ?? FOCUS_WINDOWS.mornings;
  const focusSegs = awake
    .map(([a, b]) => [Math.max(a, fStart), Math.min(b, fEnd)])
    .filter(([a, b]) => b > a);

  const awakeMinutes = awake.reduce((sum, [a, b]) => sum + (b - a), 0);
  const hours = Math.floor(awakeMinutes / 60);
  const mins = awakeMinutes % 60;

  return (
    <figure className="daybar" aria-label={`Awake ${formatClock(wake)} to ${formatClock(sleep)}`}>
      <div className="daybar-track" aria-hidden="true">
        {awake.map(([a, b]) => (
          <span key={a} className="daybar-awake" style={{ left: pct(a), width: pct(b - a) }} />
        ))}
        {focusSegs.map(([a, b]) => (
          <span key={`f${a}`} className="daybar-focus" style={{ left: pct(a), width: pct(b - a) }} />
        ))}
        {[6, 12, 18].map((h) => (
          <span key={h} className="daybar-tick" style={{ left: pct(h * 60) }} />
        ))}
      </div>
      <div className="daybar-scale tabular" aria-hidden="true">
        <span>12 AM</span>
        <span>6 AM</span>
        <span>12 PM</span>
        <span>6 PM</span>
        <span>12 AM</span>
      </div>
      <figcaption className="daybar-caption">
        <span className="daybar-key daybar-key-awake" aria-hidden="true" />
        {hours}h{mins ? ` ${mins}m` : ""} awake
        <span className="daybar-key daybar-key-focus" aria-hidden="true" />
        Best focus in the {focus === "afternoons" ? "afternoon" : focus === "evenings" ? "evening" : "morning"}
      </figcaption>
    </figure>
  );
}

/**
 * Wake, sleep, focus time and focus length: the profile fields the planner
 * schedules around. ``onChange(field, value)``.
 */
export default function RoutineFields({ profile, onChange, idPrefix = "routine" }) {
  const custom = !FOCUS_LENGTHS.includes(profile.focus_length);

  return (
    <div className="routine">
      <DayBar wake={profile.wake_time} sleep={profile.sleep_time} focus={profile.focus_time} />

      <div className="field-row">
        <div className="field">
          <label className="field-label with-icon" htmlFor={`${idPrefix}-wake`}>
            <SunIcon size={14} /> Wake up
          </label>
          <input
            className="input"
            id={`${idPrefix}-wake`}
            type="time"
            value={profile.wake_time}
            onChange={(event) => onChange("wake_time", event.target.value)}
            required
          />
        </div>
        <div className="field">
          <label className="field-label with-icon" htmlFor={`${idPrefix}-sleep`}>
            <MoonIcon size={14} /> Go to sleep
          </label>
          <input
            className="input"
            id={`${idPrefix}-sleep`}
            type="time"
            value={profile.sleep_time}
            onChange={(event) => onChange("sleep_time", event.target.value)}
            required
          />
        </div>
      </div>

      <div className="field">
        <span className="field-label" id={`${idPrefix}-focus-label`}>
          Best time to focus
        </span>
        <Segmented
          options={FOCUS_TIMES}
          value={profile.focus_time}
          onChange={(value) => onChange("focus_time", value)}
          labelledBy={`${idPrefix}-focus-label`}
          block
        />
        <p className="field-hint">The part of the day you do your best focused work.</p>
      </div>

      <div className="field">
        <span className="field-label" id={`${idPrefix}-length-label`}>
          One focus session
        </span>
        <div className="length-picker" role="group" aria-labelledby={`${idPrefix}-length-label`}>
          {FOCUS_LENGTHS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              className="length-option tabular"
              aria-pressed={profile.focus_length === minutes}
              onClick={() => onChange("focus_length", minutes)}
            >
              {minutes} min
            </button>
          ))}
          <label className={`length-custom${custom ? " is-active" : ""}`}>
            <span className="visually-hidden">Custom length in minutes</span>
            <input
              className="input tabular"
              type="number"
              min={5}
              max={240}
              step={5}
              value={profile.focus_length}
              // Empty stays empty while typing so the field can be cleared;
              // Number("") is 0, which would put a 0 straight back in.
              onChange={(event) => onChange("focus_length", event.target.value === "" ? "" : Number(event.target.value))}
              required
            />
            <span aria-hidden="true">min</span>
          </label>
        </div>
        <p className="field-hint">How long one focused session lasts, from 5 to 240 minutes.</p>
      </div>
    </div>
  );
}

export function RoutineNotes({ value, onChange, id = "routine-notes" }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        Routine and preferences <span className="field-optional">Optional</span>
      </label>
      <textarea
        className="textarea"
        id={id}
        rows={4}
        maxLength={2000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Gym Monday, Wednesday and Friday at 6pm. No studying before 10am. Long lunch on Fridays."
      />
      <p className="field-hint">Anything else K. should plan around, in your own words.</p>
    </div>
  );
}
