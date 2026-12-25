"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./button";

interface Props {
  isOpen: boolean;
  title: string;
  /** What will happen. */
  children: ReactNode;
  confirmLabel: string;
  /** "danger" is red, for something that stops or removes. */
  confirmVariant?: "primary" | "dark" | "danger";
  /** The action is running: the dialog stays open and cannot be closed. */
  busy?: boolean;
  /** The action cannot be done yet. Cancel still works. */
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Asks before an important action. Use this and never window.confirm.
 * Close it before showing a message: messages appear behind an open dialog.
 */
export function ConfirmDialog({
  isOpen,
  title,
  children,
  confirmLabel,
  confirmVariant = "primary",
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!isOpen || !dialog) return;
    // The browser keeps the focus inside, and gives it back to the button afterwards.
    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      // Without this, a second Escape closes a dialog even when onCancel says no.
      closedby={busy ? "none" : "closerequest"}
      // Only when the browser closed it by itself.
      onClose={(e) => !e.currentTarget.open && isOpen && onClose()}
      // The dialog has no padding, so a tap on the element itself is a tap outside the box.
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
      className="pointer-events-none m-auto w-[calc(100%-2.5rem)] max-w-80 scale-95 rounded-3xl bg-white text-left text-stone-900 opacity-0 shadow-[0_30px_60px_-20px_rgba(28,25,23,0.6)] transition-all transition-discrete duration-200 ease-out backdrop:bg-stone-950/0 backdrop:transition-all backdrop:transition-discrete backdrop:duration-200 open:pointer-events-auto open:scale-100 open:opacity-100 open:backdrop:bg-stone-950/50 motion-reduce:transition-none motion-reduce:backdrop:transition-none starting:open:scale-95 starting:open:opacity-0 starting:open:backdrop:bg-stone-950/0"
    >
      <div className="p-5">
        <h2 id={`${id}-title`} className="text-[17px] leading-snug font-bold tracking-tight text-balance break-words">
          {title}
        </h2>
        <div id={`${id}-text`} className="mt-1.5 text-sm leading-relaxed text-pretty break-words text-stone-600">
          {children}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button variant={confirmVariant} busy={busy} disabled={confirmDisabled} onClick={onConfirm} className="px-2!">
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
