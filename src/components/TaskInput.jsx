import { useEffect, useRef, useState } from "react";
import { ArrowUpIcon, SparkleIcon } from "./icons";

const EXAMPLES = [
  "Study for my biology exam on Thursday",
  "Gym three times this week, evenings",
  "Call mom tomorrow after lunch",
];

/** The prompt composer: describe work in plain language and K. plans it. */
export default function TaskInput({ onSubmitPrompt, isLoading }) {
  const [prompt, setPrompt] = useState("");
  const textareaRef = useRef(null);

  // Start at one line, then grow with the content up to the CSS max-height.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [prompt]);

  function handleKeyDown(event) {
    // Enter submits; Shift+Enter inserts a newline.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  function handleSubmit(event) {
    event.preventDefault();

    const trimmedPrompt = prompt.trim();

    if (!trimmedPrompt || isLoading) return;

    onSubmitPrompt(trimmedPrompt);
    setPrompt("");
  }

  const canSubmit = prompt.trim() && !isLoading;

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <div className="composer-field">
        <SparkleIcon className="composer-icon" />
        <textarea
          ref={textareaRef}
          className="composer-textarea"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="What do you need to get done?"
          aria-label="Describe what you need to do"
          rows={1}
        />
        <button
          type="submit"
          className="composer-submit"
          aria-label={isLoading ? "Planning" : "Plan it"}
          disabled={!canSubmit}
        >
          {isLoading ? <span className="spinner" /> : <ArrowUpIcon />}
        </button>
      </div>

      <div className="composer-footer">
        <div className="composer-examples">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="composer-example"
              onClick={() => {
                setPrompt(example);
                textareaRef.current?.focus();
              }}
            >
              {example}
            </button>
          ))}
        </div>
        <span className="composer-hint">
          <span className="kbd">Enter</span> to plan
        </span>
      </div>
    </form>
  );
}
