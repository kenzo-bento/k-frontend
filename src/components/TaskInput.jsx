import { useEffect, useRef, useState } from "react";

function UploadIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 19V5" />
      <path d="M5 12l7-7 7 7" />
    </svg>
  );
}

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

  return (
    <form className="task-input" onSubmit={handleSubmit}>
      <div className="task-input-row">
        <textarea
          ref={textareaRef}
          className="task-textarea"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="What's on your mind?"
          rows={1}
        />

        <button
          type="submit"
          className="submit-circle"
          aria-label={isLoading ? "Processing" : "Add to inbox"}
          disabled={!prompt.trim() || isLoading}
        >
          {isLoading ? <span className="loading-spinner" /> : <UploadIcon />}
        </button>
      </div>
    </form>
  );
}
