import { useEffect, useRef } from "react";
import { CloseIcon } from "./icons";

/**
 * A centred dialog on the native <dialog> element, which provides the focus
 * trap, Escape to close and the inert background for free.
 */
export default function Modal({ title, onClose, children, footer, width = 480 }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  function handleCancel(event) {
    // Escape: let React decide when to unmount.
    event.preventDefault();
    onClose();
  }

  function handleBackdropClick(event) {
    if (event.target === dialogRef.current) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      style={{ "--modal-w": `${width}px` }}
      onCancel={handleCancel}
      onMouseDown={handleBackdropClick}
      aria-labelledby="modal-title"
    >
      <div className="modal-panel">
        <header className="modal-header">
          <h2 id="modal-title">{title}</h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm"
            onClick={onClose}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="modal-body">{children}</div>

        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </dialog>
  );
}
