"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  canUseAppLock,
  getLockStatus,
  turnOffAppLock,
  turnOnAppLock,
  type LockStatus,
} from "@/lib/app-lock";
import { showError, showSuccess } from "@/lib/notify";

/** Edit shop: lock the owner app on this phone with its fingerprint or Face ID. */
export function AppLockSetting() {
  const [canUse, setCanUse] = useState<boolean | null>(null);
  const [status, setStatus] = useState<LockStatus | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([canUseAppLock(), getLockStatus()]).then(
      ([can, lock]) => {
        if (!active) return;
        setCanUse(can);
        setStatus(lock);
      },
      () => active && setCanUse(false),
    );
    return () => {
      active = false;
    };
  }, []);

  async function run(action: () => Promise<LockStatus>, done: string) {
    setBusy(true);
    try {
      setStatus(await action());
      showSuccess(done);
    } catch (err) {
      showError(err);
    }
    setBusy(false);
  }

  if (canUse === null) return null;
  const isOn = !!status?.isOn;

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)]">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#2d2521] text-amber-200">
          <Icon name="fingerprint" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold tracking-tight text-stone-900">App lock</h2>
            {isOn && (
              <span className="rounded-md bg-green-100 px-1.5 py-0.5 text-[11px] font-semibold text-green-800">
                On
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">
            {canUse
              ? "Like a bank app: each time you open this app, it asks for your fingerprint or Face ID. Only on this phone."
              : "This phone or browser cannot check a fingerprint or face. Try on your phone, from the home screen app or Chrome / Safari."}
          </p>
        </div>
      </div>

      {canUse && !isOn && (
        <Button
          variant="dark"
          busy={busy}
          className="mt-4 w-full"
          onClick={() => run(turnOnAppLock, "App lock is on for this phone.")}
        >
          Turn on app lock
        </Button>
      )}

      {isOn && (
        <Button
          variant="secondary"
          busy={busy}
          className="mt-4 w-full"
          onClick={() => run(turnOffAppLock, "App lock is off for this phone.")}
        >
          Turn off app lock
        </Button>
      )}
    </section>
  );
}
