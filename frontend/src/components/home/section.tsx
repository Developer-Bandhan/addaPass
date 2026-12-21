import type { ReactNode } from "react";

/** The page width of the home page. */
export const WIDTH = "mx-auto w-full max-w-6xl px-5";

/** A wavy line drawn under the small label above a heading. */
export function Squiggle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 12" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path
        pathLength={1}
        className="draw-line"
        d="M2 8c30-6 50-6 72-2s46 4 66-1 40-5 58 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The small label above a heading. */
export function Eyebrow({ children, isDark = false }: { children: ReactNode; isDark?: boolean }) {
  return (
    <p
      className={`relative inline-block pb-2 text-sm font-semibold ${isDark ? "text-amber-200" : "text-stone-700"}`}
    >
      {children}
      <Squiggle className="absolute inset-x-0 bottom-0 h-2 w-full text-amber-400" />
    </p>
  );
}

/** The label, the big heading and a line of text, in the middle or on the left. */
export function SectionTitle({
  eyebrow,
  title,
  text,
  isDark = false,
  isLeft = false,
}: {
  eyebrow: string;
  title: ReactNode;
  text?: ReactNode;
  isDark?: boolean;
  isLeft?: boolean;
}) {
  return (
    <div className={`rise-in-view ${isLeft ? "" : "mx-auto text-center"} max-w-3xl`}>
      <Eyebrow isDark={isDark}>{eyebrow}</Eyebrow>
      <h2
        className={`headline mt-4 text-[44px] text-balance sm:text-6xl lg:text-[76px] ${
          isDark ? "text-[#fdf6ec]" : "text-[#2a1a12]"
        }`}
      >
        {title}
      </h2>
      {text && (
        <p
          className={`mt-4 text-base leading-relaxed text-pretty sm:text-lg ${
            isLeft ? "max-w-xl" : "mx-auto max-w-xl"
          } ${isDark ? "text-stone-300" : "text-stone-600"}`}
        >
          {text}
        </p>
      )}
    </div>
  );
}
