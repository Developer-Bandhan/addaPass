"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadFailed } from "@/components/ui/load-failed";
import { errorMessage } from "@/lib/api";
import { showError, showSuccess } from "@/lib/notify";
import { getCounterDevices, revokeCounterDevice, type CounterDevice, type CounterDevices } from "@/lib/owner-api";
import { formatDateTime } from "@/lib/time";
import { useOwner } from "./owner-context";

/** Devices that can show the counter QR. Nothing is shown when there are none. */
export function CounterPhones() {
  const { shop } = useOwner();
  const [list, setList] = useState<CounterDevices | null>(null);
  const [error, setError] = useState("");
  /** The device in the dialog. It stays set while the dialog closes, so the text does not vanish. */
  const [asked, setAsked] = useState<CounterDevice | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      getCounterDevices(shop.id).then(
        (loaded) => {
          if (!active) return;
          setList(loaded);
          setError("");
        },
        (err) => active && setError(errorMessage(err)),
      );
    load();
    const timer = setInterval(load, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [shop.id]);

  async function remove(device: CounterDevice) {
    setBusy(true);
    try {
      await revokeCounterDevice(shop.id, device.id);
      setList((old) => old && { ...old, devices: old.devices.filter((d) => d.id !== device.id) });
      showSuccess(device.isStaff ? `"${device.name}" is stopped.` : `"${device.name}" no longer shows the QR.`);
    } catch (err) {
      showError(err);
    }
    setBusy(false);
    setIsAsking(false);
  }

  if (!list) return error && <LoadFailed message={error} />;
  const { devices, limit } = list;
  const hasBranches = shop.branches.length > 1;
  if (devices.length === 0) return null;

  return (
    <section className="animate-rise overflow-hidden rounded-3xl border border-stone-200/90 bg-white shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)]">
      <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
        <div>
          <h2 className="text-sm font-bold tracking-tight text-stone-900">Counter phones</h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Lost or changed your counter phone? Tap Stop.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-stone-700">
          {devices.length} of {limit}
        </span>
      </div>

      <ul className="divide-y divide-stone-100">
        {devices.map((device) => (
          <li key={device.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  device.isOnline ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-500"
                }`}
                aria-hidden="true"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className="h-4.5 w-4.5">
                  <rect x="5.5" y="2.5" width="9" height="15" rx="2" />
                  <path strokeLinecap="round" d="M9 14.5h2" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-stone-900">{device.name}{device.isStaff && " (staff)"}{hasBranches && ` · ${device.branchName}`}</p>
                <p
                  className={`flex items-center gap-1.5 text-xs ${
                    device.isOnline ? "font-medium text-emerald-700" : "text-stone-500"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      device.isOnline ? "bg-emerald-500" : "bg-stone-300"
                    }`}
                    aria-hidden="true"
                  />
                  {device.isOnline
                    ? "Working now"
                    : device.lastSeenAt
                      ? `Last seen ${formatDateTime(device.lastSeenAt)}`
                      : "Not used yet"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setAsked(device);
                setIsAsking(true);
              }}
              aria-label={`Stop ${device.name}`}
              className="inline-flex min-h-9 shrink-0 cursor-pointer items-center rounded-xl border border-red-200 bg-red-50/70 px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
            >
              Stop
            </button>
          </li>
        ))}
      </ul>

      {asked && (
        <ConfirmDialog
          isOpen={isAsking}
          title={`Stop "${asked.name}"?`}
          confirmLabel="Stop"
          confirmVariant="danger"
          busy={busy}
          onConfirm={() => remove(asked)}
          onClose={() => setIsAsking(false)}
        >
          {asked.isOnline
            ? asked.isStaff
              ? "It is in use now. "
              : "It is showing the counter QR now. "
            : asked.lastSeenAt && `Last seen ${formatDateTime(asked.lastSeenAt)}. `}
          {asked.isStaff
            ? `Your staff in ${asked.branchName} cannot use it any more.`
            : "It will not show the counter QR any more."}
        </ConfirmDialog>
      )}
    </section>
  );
}
