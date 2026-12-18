"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { errorMessage } from "@/lib/api";
import {
  FEEDBACK_KINDS,
  getFeedbackStatus,
  sendFeedback,
  type FeedbackFrom,
  type FeedbackKind,
} from "@/lib/feedback-api";
import { showSuccess } from "@/lib/notify";

const MESSAGE_MAX = 1000;

/** "Found a problem or have an idea?" Shown while the admin has feedback on. */
export function FeedbackBox({ from }: { from: FeedbackFrom }) {
  const pathname = usePathname();
  const id = useId();
  const [isOn, setIsOn] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("bug");
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    // Without an answer the box stays hidden: feedback is extra, never in the way.
    getFeedbackStatus().then(
      (on) => active && setIsOn(on),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);

  if (!isOn) return null;

  async function send() {
    if (message.trim().length < 5) return setProblem("Please write a little more.");
    setBusy(true);
    try {
      await sendFeedback(from, { kind, message, page: pathname });
      setIsOpen(false);
      setMessage("");
      setKind("bug");
      // After closing: messages appear behind an open dialog.
      showSuccess("Thank you! We read every message.");
    } catch (err) {
      setProblem(errorMessage(err));
    }
    setBusy(false);
  }

  return (
    <section className="flex items-center gap-3 rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-2xs">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className="h-5 w-5" aria-hidden="true">
          <path strokeLinejoin="round" d="M4 4.5h12A1.5 1.5 0 0 1 17.5 6v7a1.5 1.5 0 0 1-1.5 1.5h-6.5L6 17v-2.5H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5Z" />
          <path strokeLinecap="round" d="M6.5 8.5h7M6.5 11h4.5" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-stone-900">Problem or idea?</p>
        <p className="text-[11px] leading-snug text-stone-500">Tell us and help make AddaPass better.</p>
      </div>
      <button
        type="button"
        onClick={() => {
          setProblem("");
          setIsOpen(true);
        }}
        className="min-h-9 shrink-0 cursor-pointer rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 shadow-2xs transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-brand"
      >
        Send feedback
      </button>

      <ConfirmDialog
        isOpen={isOpen}
        title="Send feedback"
        confirmLabel="Send"
        confirmVariant="dark"
        busy={busy}
        onConfirm={send}
        onClose={() => setIsOpen(false)}
      >
        <span className="block">What is it about?</span>
        <span role="radiogroup" aria-label="What is it about?" className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
          {FEEDBACK_KINDS.map((item) => {
            const active = kind === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setKind(item.value)}
                className={`min-h-8 cursor-pointer rounded-lg text-xs font-semibold transition-all ${
                  active ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500 hover:text-stone-800"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </span>
        <label htmlFor={`${id}-message`} className="sr-only">
          Your message
        </label>
        <span className="relative mt-3 block">
          <textarea
            id={`${id}-message`}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (problem) setProblem("");
            }}
            maxLength={MESSAGE_MAX}
            rows={5}
            placeholder={
              kind === "bug"
                ? "What went wrong? What did you tap before it happened?"
                : kind === "idea"
                  ? "What would make AddaPass better for you?"
                  : "Write anything you want us to know…"
            }
            aria-invalid={problem ? true : undefined}
            className="block w-full resize-none rounded-xl border border-stone-300 bg-white px-3 py-2.5 pb-7 text-sm text-stone-900 outline-none placeholder:text-stone-400 focus:border-stone-900 aria-invalid:border-red-500"
          />
          <span className="pointer-events-none absolute right-2.5 bottom-2 text-[11px] tabular-nums text-stone-400">
            {message.length}/{MESSAGE_MAX}
          </span>
        </span>
        {problem && (
          <span role="alert" className="mt-1.5 block text-xs font-medium text-red-700">
            {problem}
          </span>
        )}
      </ConfirmDialog>
    </section>
  );
}
