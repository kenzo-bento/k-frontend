import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertIcon, BellIcon, CheckIcon, CloseIcon } from "../icons";

const ToastContext = createContext(null);

const DURATION = { success: 3500, error: 6000, info: 8000 };

/** Short confirmations and failures that aren't tied to one place on screen. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (message, type = "success", action = null) => {
      const id = (nextId.current += 1);
      // At most three at once; the oldest goes first.
      setToasts((current) => [...current.slice(-2), { id, message, type, action }]);
      setTimeout(() => dismiss(id), DURATION[type] ?? 4000);
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      success: (message) => show(message, "success"),
      error: (message) => show(message, "error"),
      // A heads-up, e.g. a reminder that arrived while K. is open; ``action``
      // is an optional { label, onClick } button.
      info: (message, action = null) => show(message, "info", action),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="region" aria-label="Notifications">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.type}`}
            role={toast.type === "error" ? "alert" : "status"}
          >
            <span className="toast-icon">
              {toast.type === "error" ? (
                <AlertIcon size={12} />
              ) : toast.type === "info" ? (
                <BellIcon size={12} />
              ) : (
                <CheckIcon size={11} />
              )}
            </span>
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  dismiss(toast.id);
                  toast.action.onClick();
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button type="button" className="icon-btn" onClick={() => dismiss(toast.id)} aria-label="Dismiss">
              <CloseIcon size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  return useContext(ToastContext);
}
