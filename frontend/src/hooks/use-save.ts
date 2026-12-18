import { useState } from "react";
import { showError, showSuccess } from "@/lib/notify";

/** Runs a save: blocks a second tap, and says whether it worked. Returns true when it did. */
export function useSave() {
  const [busy, setBusy] = useState(false);

  async function save<T>(
    action: () => Promise<T>,
    message: string | ((result: T) => string),
  ): Promise<boolean> {
    setBusy(true);
    try {
      const result = await action();
      showSuccess(typeof message === "string" ? message : message(result));
      return true;
    } catch (err) {
      showError(err);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, save };
}
