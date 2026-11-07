import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Spinner } from "../ui/controls";

const EXAMPLES = [
  "I have a neuroscience exam next Friday",
  "Gym three times this week, evenings",
  "Meeting with my advisor Friday at 10",
  "Block time for research on Wednesday",
];

/**
 * Tell K. what you need to do, in your own words. Enter sends; Shift+Enter
 * starts a new line. Controlled: the parent owns ``value``. ``answering``:
 * K. asked a question, and what's typed here is the answer.
 */
const Composer = forwardRef(function Composer(
  { value, onChange, onSubmit, busy = false, answering = false, autoFocus = false, showExamples = true, id = "composer" },
  ref
) {
  const textareaRef = useRef(null);

  useImperativeHandle(ref, () => ({ focus: () => textareaRef.current?.focus() }), []);

  // Grow with the content up to the CSS max-height.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  function handleKeyDown(event) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  function handleSubmit(event) {
    event.preventDefault();
    const prompt = value.trim();
    if (!prompt || busy) return;
    onSubmit(prompt);
  }

  const canSubmit = Boolean(value.trim()) && !busy;

  return (
    <form className={`composer${busy ? " is-busy" : ""}`} onSubmit={handleSubmit}>
      <div className="composer-box">
        <label htmlFor={id} className="visually-hidden">
          Tell K. what you need to do
        </label>
        <textarea
          id={id}
          ref={textareaRef}
          className="composer-input display"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={answering ? "Answer K.…" : "What do you need to get done?"}
          rows={1}
          autoFocus={autoFocus}
        data-autofocus={autoFocus || undefined}
          aria-describedby={`${id}-hint`}
          enterKeyHint="send"
        />

        <div className="composer-bar">
          <p id={`${id}-hint`} className="composer-hint">
            {busy ? (
              "K. is planning. You can keep working."
            ) : (
              <>
                <span className="kbd">Enter</span> {answering ? "to answer" : "to plan"}
                <span className="composer-hint-extra">
                  <span className="kbd">Shift</span>
                  <span className="kbd">Enter</span> for a new line
                </span>
              </>
            )}
          </p>
          <button type="submit" className="btn btn-primary composer-send" disabled={!canSubmit}>
            {busy ? <Spinner small /> : null}
            {busy ? "Planning" : answering ? "Answer" : "Plan it"}
          </button>
        </div>
      </div>

      {showExamples && !answering && !value && !busy && (
        <div className="composer-examples" aria-label="Examples">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="composer-example"
              onClick={() => {
                onChange(example);
                textareaRef.current?.focus();
              }}
            >
              {example}
            </button>
          ))}
        </div>
      )}
    </form>
  );
});

export default Composer;
