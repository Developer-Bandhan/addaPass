// The focus ring shows only for the keyboard, not after a tap or click, and sits on the chip's edge so a
// scrolling row does not cut it.
const CHIP =
  "inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand";

/** The round filter buttons of the owner app. */
export const chipClass = (isOn: boolean) =>
  `${CHIP} ${isOn ? "border-[#2d2521] bg-[#2d2521] text-white" : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"}`;
