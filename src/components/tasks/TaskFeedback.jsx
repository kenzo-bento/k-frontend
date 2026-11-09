import { useId, useState } from "react";
import { Spinner } from "../ui/controls";
import { send_feedback } from "../services/memory";

/**
 * "How did it go?" under a finished or past task: the user's own words,
 * which K. keeps and learns from (how long things take, what works when).
 */
export default function TaskFeedback({ item }) {
  const fieldId = useId();
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const note = text.trim();
    if (!note || sending) return;
    setSending(true);
    setError("");
    try {
      await send_feedback({ item, text: note });
      setSent(note);
      setText("");
    } catch (err) {
      setError(err.message || "Your note couldn't be sent. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="sheet-feedback" aria-labelledby={`${fieldId}-label`}>
      <label id={`${fieldId}-label`} htmlFor={fieldId} className="sheet-feedback-title">
        How did it go?
      </label>
      {sent ? (
        <p className="sheet-feedback-sent" role="status">
          <span className="sheet-feedback-quote">{sent}</span>
          K. will keep this in mind next time.{" "}
          <button type="button" className="link-btn" onClick={() => setSent("")}>
            Add another note
          </button>
        </p>
      ) : (
        <form className="sheet-feedback-form" onSubmit={handleSubmit}>
          <textarea
            id={fieldId}
            className="textarea"
            rows={2}
            maxLength={4000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Took longer than planned, went well in the morning, too tired after lunch…"
          />
          <div className="sheet-feedback-bar">
            <p className="field-hint">K. learns from notes like this when it plans.</p>
            <button type="submit" className="btn btn-secondary btn-sm" disabled={!text.trim() || sending}>
              {sending && <Spinner small />}
              {sending ? "Sending…" : "Tell K."}
            </button>
          </div>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
