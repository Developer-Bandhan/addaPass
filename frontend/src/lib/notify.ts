import toast from "react-hot-toast";
import { ApiError, errorMessage } from "./api";

const READ_MS = 5000;

/** The first wrong field says more than the general "Please check the details." */
function problemText(problem: unknown): string {
  if (typeof problem === "string") return problem;
  const field = problem instanceof ApiError && Object.values(problem.fields).find(Boolean);
  return field || errorMessage(problem);
}

// Only the newest message stays. Removing the old one first also makes a repeated message move,
// so people notice that their second tap did something.

/** Shows a caught error, or a text, at the top of the screen. */
export function showError(problem: unknown) {
  toast.remove();
  toast.error(problemText(problem), {
    duration: READ_MS,
    ariaProps: { role: "alert", "aria-live": "assertive" },
  });
}

export function showSuccess(text: string) {
  toast.remove();
  toast.success(text, { duration: READ_MS });
}

/** Stays until hideMessage or the next message. */
export function showWaiting() {
  toast.remove();
  toast.loading("Please wait…");
}

export const hideMessage = () => toast.remove();
