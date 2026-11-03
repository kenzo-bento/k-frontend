import { useEffect, useId, useRef, useState } from "react";

/**
 * A small dropdown menu. ``trigger`` receives the props to spread on the
 * button that opens it; ``children`` is a function of ``close``.
 * Arrow keys move between items, Escape closes and returns focus.
 */
export default function Menu({ trigger, children, place = "bottom-end", label }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;

    function handlePointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }

    function handleKey(event) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    // Focus the first item, as a menu should.
    rootRef.current?.querySelector('[role="menuitem"]')?.focus();

    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function handleListKey(event) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = [...event.currentTarget.querySelectorAll('[role="menuitem"]')];
    const index = items.indexOf(document.activeElement);
    const next = event.key === "ArrowDown" ? index + 1 : index - 1;
    items[(next + items.length) % items.length]?.focus();
  }

  const close = () => setOpen(false);

  return (
    <div className="menu" ref={rootRef}>
      {trigger({
        ref: buttonRef,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? listId : undefined,
        onClick: () => setOpen((value) => !value),
      })}
      {open && (
        <div id={listId} className="menu-list" role="menu" aria-label={label} data-place={place} onKeyDown={handleListKey}>
          {children(close)}
        </div>
      )}
    </div>
  );
}
