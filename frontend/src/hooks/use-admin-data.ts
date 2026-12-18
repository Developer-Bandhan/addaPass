import { useEffect, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";

const TYPING_PAUSE_MS = 250;

/**
 * Loads data for an admin page. While new data loads after a change, the old data stays, so a list
 * does not jump. Sends the admin to the login page when the login ended.
 */
export function useAdminData<T>(path: string) {
  const [result, setResult] = useState<{ path: string; data: T } | null>(null);
  const [failure, setFailure] = useState<{ path: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    // A short wait, so that typing in a search field sends one request and not one per letter.
    const timer = setTimeout(
      () =>
        api<T>(`/admin${path}`).then(
          (data) => {
            if (!active) return;
            setResult({ path, data });
            setFailure(null);
          },
          (err) => {
            if (!active) return;
            if (err instanceof ApiError && err.status === 401) {
              window.location.replace("/admin/login");
            } else if (err instanceof ApiError && err.code === "NOT_FOUND") {
              // The secret link of this device was replaced. The server now shows "not found".
              window.location.reload();
            } else {
              setFailure({ path, message: errorMessage(err) });
            }
          },
        ),
      path.includes("search=") ? TYPING_PAUSE_MS : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, attempt]);

  return {
    data: result?.data ?? null,
    error: failure?.path === path ? failure.message : "",
    isLoading: result?.path !== path && failure?.path !== path,
    retry: () => {
      setFailure(null);
      setAttempt((n) => n + 1);
    },
  };
}
