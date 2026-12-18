"use client";

import { Toaster as HotToaster } from "react-hot-toast";

/** Shows the messages from lib/notify.ts, on every page. */
export function Toaster() {
  return (
    <HotToaster
      position="top-center"
      containerClassName="print:hidden"
      // Below the notch when the app is opened from an iPhone home screen.
      containerStyle={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
      toastOptions={{
        // Taps go through to the buttons behind it, such as "Log out".
        className:
          "!pointer-events-none !max-w-sm !rounded-xl !border !border-stone-200 !bg-white !px-4 !py-3 !text-sm !font-medium !text-stone-900 !shadow-lg",
        success: { iconTheme: { primary: "#059669", secondary: "#fff" } },
        error: { iconTheme: { primary: "#dc2626", secondary: "#fff" } },
        loading: { iconTheme: { primary: "#c2410c", secondary: "#e7e5e4" } },
      }}
    />
  );
}
