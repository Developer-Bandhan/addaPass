"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { errorMessage } from "@/lib/api";
import { deviceName } from "@/lib/device-name";
import { acceptStaffLink, readStaffLink } from "@/lib/staff-api";

/** Opened by the owner's link on the phone of the staff. One tap, and the phone works for the branch. */
export function StaffSetup() {
  const router = useRouter();
  const token = useSearchParams().get("t") ?? "";
  const [link, setLink] = useState<{ shopName: string; branchName: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    readStaffLink(token).then(
      (found) => active && setLink(found),
      (err) => active && setError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [token]);

  async function accept() {
    setBusy(true);
    try {
      await acceptStaffLink(token, deviceName());
      router.replace("/counter");
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  }

  if (!link && !error) return <p className="text-sm font-semibold text-stone-800">Please wait…</p>;
  return (
    <div className="animate-rise w-full max-w-sm rounded-3xl border border-stone-200/90 bg-white p-7 text-center shadow-[0_14px_34px_-16px_rgba(28,25,23,0.18)]">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-600">
        <Icon name={error ? "close" : "qr"} className="h-6 w-6" />
      </span>
      {error || !link ? (
        <>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-stone-900">This did not work</h1>
          <p role="alert" className="mt-1.5 text-sm text-stone-600">
            {error}
          </p>
        </>
      ) : (
        <>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-balance break-words text-stone-900">
            Use this phone for {link.branchName}?
          </h1>
          <p className="mt-1.5 text-sm break-words text-stone-600">
            It becomes a staff phone of {link.shopName}. You need no login. The owner can stop it at any time.
          </p>
          <Button busy={busy} onClick={accept} className="mt-6 w-full">
            Use this phone
          </Button>
        </>
      )}
    </div>
  );
}
