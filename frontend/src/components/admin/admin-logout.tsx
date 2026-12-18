"use client";

import { useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { adminLogout, adminLogoutOthers, getAdminMe } from "@/lib/admin-api";
import { showError } from "@/lib/notify";

interface Props {
  className: string;
  label?: string;
  children: ReactNode;
}

/** Asks before logging out, and can end the logins on the admin's other devices too. */
export function AdminLogout({ className, label, children }: Props) {
  const [isAsking, setIsAsking] = useState(false);
  const [others, setOthers] = useState(0);
  const [alsoOthers, setAlsoOthers] = useState(false);
  const [busy, setBusy] = useState(false);

  function ask() {
    setAlsoOthers(false);
    setIsAsking(true);
    getAdminMe().then((me) => setOthers(me.otherDevices), () => setOthers(0));
  }

  async function logOut() {
    setBusy(true);
    try {
      if (alsoOthers) await adminLogoutOthers();
      await adminLogout();
      // A full page load also clears the names and numbers from memory.
      window.location.replace("/admin/login");
    } catch (err) {
      setBusy(false);
      setIsAsking(false);
      showError(err);
    }
  }

  return (
    <>
      <button type="button" onClick={ask} aria-label={label} className={className}>
        {children}
      </button>
      <ConfirmDialog
        isOpen={isAsking}
        title="Log out?"
        confirmLabel="Log out"
        confirmVariant="dark"
        busy={busy}
        onConfirm={logOut}
        onClose={() => setIsAsking(false)}
      >
        <span className="block">You need the password and the code to come back.</span>
        {others > 0 && (
          <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl bg-stone-100 p-3 text-[13px] text-stone-800">
            <input
              type="checkbox"
              checked={alsoOthers}
              onChange={(e) => setAlsoOthers(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-stone-900"
            />
            <span>
              Also log out on my {others} other device{others === 1 ? "" : "s"}
            </span>
          </label>
        )}
      </ConfirmDialog>
    </>
  );
}
