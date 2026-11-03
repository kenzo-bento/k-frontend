import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "../icons";

/**
 * A dialog on the native <dialog> element, which provides the focus trap,
 * Escape to close and the inert background.
 *
 * ``variant="center"`` is a centred dialog; ``variant="sheet"`` slides in
 * from the right (from the bottom on phones) for details and editing.
 */
export default function Dialog({
  title,
  onClose,
  children,
  footer,
  actions,
  width,
  variant = "center",
  hideTitle = false,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      // showModal focuses the first control; prefer the one marked for it.
      dialog.querySelector("[data-autofocus]")?.focus();
    }
    return () => dialog?.close();
  }, []);

  function handleCancel(event) {
    // Escape: let React decide when to unmount.
    event.preventDefault();
    onClose();
  }

  function handleBackdrop(event) {
    if (event.target === dialogRef.current) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className={`dialog dialog-${variant}`}
      style={width ? { "--dialog-w": `${width}px` } : undefined}
      onCancel={handleCancel}
      onMouseDown={handleBackdrop}
      aria-labelledby={titleId}
    >
      <div className="dialog-panel">
        <header className="dialog-header">
          <h2 id={titleId} className={hideTitle ? "visually-hidden" : "dialog-title"}>
            {title}
          </h2>
          {hideTitle && <span className="spacer" style={{ flex: 1 }} />}
          {actions}
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </header>

        <div className="dialog-body">{children}</div>

        {footer && <footer className="dialog-footer">{footer}</footer>}
      </div>
    </dialog>
  );
}
