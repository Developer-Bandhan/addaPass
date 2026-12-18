import type { ComponentProps } from "react";

const BASE =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold " +
  "transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";

const VARIANT = {
  primary: "bg-brand text-white shadow-xs hover:bg-brand-dark",
  secondary: "border border-stone-300 bg-white text-stone-800 shadow-2xs hover:bg-stone-50",
  dark: "bg-[#2d2521] text-white shadow-xs hover:bg-[#1a1512]",
  danger: "bg-red-700 text-white shadow-xs hover:bg-red-800",
};

export const buttonClass = (variant: keyof typeof VARIANT = "primary") =>
  `${BASE} ${VARIANT[variant]}`;

interface Props extends ComponentProps<"button"> {
  variant?: keyof typeof VARIANT;
  /** Shows "Please wait…" and blocks more taps. */
  busy?: boolean;
}

export function Button({
  variant = "primary",
  busy = false,
  type = "button",
  className = "",
  disabled,
  children,
  ...rest
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      className={`${buttonClass(variant)} ${className}`}
      {...rest}
    >
      {busy ? (
        <>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4 animate-spin"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
            <path
              d="M21 12a9 9 0 0 0-9-9"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          <span>Please wait…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
