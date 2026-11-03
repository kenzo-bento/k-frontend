import { useState } from "react";
import { sign_up } from "../components/services/profile";
import { FOCUS_TIMES } from "../data/focusTimes";
import AuthLayout from "../components/AuthLayout";

const DEFAULT_PROFILE = {
  wake_time: "07:00",
  sleep_time: "23:00",
  focus_time: "mornings",
  focus_length: 25,
  routine: "",
};

export default function OnboardingPage({ token, onComplete }) {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;

    // focus_length stays a string while typing so the field can be cleared;
    // Number("") is 0, which would put a 0 straight back into the input.
    setProfile((currentProfile) => ({
      ...currentProfile,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const data = await sign_up({
        profile: { ...profile, focus_length: Number(profile.focus_length) },
        token,
      });
      onComplete?.(data);
    } catch (err) {
      setError(err.message || "Could not save your profile.");
      setIsLoading(false);
    }
  }

  return (
    <AuthLayout
      step="Step 1 of 2"
      title="Set up your day"
      subtitle="K. plans around your natural rhythm, so the plan fits the way you actually work."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="field-row">
          <div className="field">
            <label className="field-label" htmlFor="wake_time">Wake up</label>
            <input
              className="input"
              id="wake_time"
              name="wake_time"
              type="time"
              value={profile.wake_time}
              onChange={handleChange}
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="sleep_time">Go to sleep</label>
            <input
              className="input"
              id="sleep_time"
              name="sleep_time"
              type="time"
              value={profile.sleep_time}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="field">
          <span className="field-label" id="focus-time-label">Best focus</span>
          <div className="segmented segmented-full" role="group" aria-labelledby="focus-time-label">
            {FOCUS_TIMES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={profile.focus_time === value}
                onClick={() => setProfile((current) => ({ ...current, focus_time: value }))}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="field-hint">The part of the day you do your best focused work.</p>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="focus_length">Focus block (minutes)</label>
          <input
            className="input"
            id="focus_length"
            name="focus_length"
            type="number"
            min={5}
            max={240}
            step={5}
            value={profile.focus_length}
            onChange={handleChange}
            required
          />
          <p className="field-hint">How long one focused session lasts, 5 to 240 minutes.</p>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="routine">
            Routine and preferences <span className="field-optional">Optional</span>
          </label>
          <textarea
            className="input textarea"
            id="routine"
            name="routine"
            rows={4}
            maxLength={2000}
            value={profile.routine}
            onChange={handleChange}
            placeholder="e.g. Gym Mon/Wed/Fri at 6pm. No meetings before 10am. I like a long lunch on Fridays."
          />
          <p className="field-hint">Anything else K. should plan around, in your own words.</p>
        </div>

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={isLoading}>
          {isLoading && <span className="spinner" />}
          {isLoading ? "Saving…" : "Continue"}
        </button>
      </form>
    </AuthLayout>
  );
}
