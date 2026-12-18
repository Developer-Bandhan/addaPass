"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

interface Props {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  hasError?: boolean;
}

const LENGTH = 4;

/** Segmented 4-digit OTP input built for mobile SMS autofill, paste, and keyboard entry. */
export function OtpInput({ value, onChange, disabled = false, autoFocus = false, hasError = false }: Props) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] ?? "");

  function focusAt(index: number) {
    const clamped = Math.max(0, Math.min(LENGTH - 1, index));
    inputs.current[clamped]?.focus();
  }

  function setFromDigits(nextDigits: string[], nextFocusIndex: number) {
    onChange(nextDigits.join("").slice(0, LENGTH));
    focusAt(nextFocusIndex);
  }

  function handleChange(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      onChange(next.join(""));
      return;
    }

    // Handles iOS/Android SMS autofill or multi-character input into a single box.
    if (cleaned.length > 1) {
      const spread = cleaned.slice(0, LENGTH).split("");
      const next = Array.from({ length: LENGTH }, (_, i) => spread[i] ?? "");
      setFromDigits(next, Math.min(spread.length, LENGTH - 1));
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setFromDigits(next, Math.min(index + 1, LENGTH - 1));
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = "";
        setFromDigits(next, index);
      } else if (index > 0) {
        next[index - 1] = "";
        setFromDigits(next, index - 1);
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusAt(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusAt(index + 1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, LENGTH);
    if (!pasted) return;
    event.preventDefault();
    const next = Array.from({ length: LENGTH }, (_, i) => pasted[i] ?? "");
    setFromDigits(next, Math.min(pasted.length, LENGTH - 1));
  }

  return (
    <div className="flex justify-center gap-3" role="group" aria-label="4-digit OTP">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={index === 0 ? LENGTH : 1}
          autoFocus={autoFocus && index === 0}
          disabled={disabled}
          value={digit}
          aria-label={`OTP digit ${index + 1}`}
          aria-invalid={hasError}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
          className={
            "h-13 w-13 rounded-xl border bg-white text-center text-xl font-semibold tabular-nums text-stone-900 selection:bg-transparent " +
            "transition-all focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none disabled:bg-stone-50 disabled:text-stone-400 " +
            (hasError ? "border-red-500" : digit ? "border-stone-400" : "border-stone-300")
          }
        />
      ))}
    </div>
  );
}
