"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function AdminConfirmSubmit({
  children,
  title,
  description,
  confirmLabel = "Confirm",
}: {
  children: ReactNode;
  title: string;
  description: string;
  confirmLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, submitting]);

  function confirm() {
    setSubmitting(true);
    const form = buttonRef.current?.form;
    if (form) form.requestSubmit();
    else setSubmitting(false);
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="button button-secondary button-small"
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      {open && (
        <div
          className="confirm-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting)
              setOpen(false);
          }}
        >
          <div
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-confirm-title"
            aria-describedby="admin-confirm-description"
          >
            <h2 id="admin-confirm-title">{title}</h2>
            <p id="admin-confirm-description">{description}</p>
            <div className="confirm-actions">
              <button
                ref={cancelRef}
                type="button"
                className="button button-secondary"
                disabled={submitting}
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-danger"
                disabled={submitting}
                onClick={confirm}
              >
                {submitting ? "Working…" : confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
