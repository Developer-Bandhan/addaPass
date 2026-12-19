"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import { saveOtpMode, type OtpMode } from "@/lib/admin-api";
import { Panel } from "./parts";

const rupees = (amount: number) =>
  `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** On the overview: switches login between the fixed test code and real SMS codes. */
export function LoginCode() {
  const { data, retry } = useAdminData<OtpMode>("/otp");
  const { busy, save } = useSave();
  const [isAsking, setIsAsking] = useState(false);
  if (!data) return null;

  const { useTestCode, canSendSms, canUseTestCode, smsBalance, smsPerDay } = data;
  const canSwitch = useTestCode ? canSendSms : canUseTestCode;

  async function change() {
    const saved = await save(
      () => saveOtpMode(!useTestCode),
      useTestCode ? "Real SMS codes are on." : "The test code is on. No SMS is sent.",
    );
    setIsAsking(false);
    if (saved) retry();
  }

  return (
    <Panel
      title="Login code"
      action={
        <button
          type="button"
          role="switch"
          aria-checked={useTestCode}
          disabled={busy || !canSwitch}
          onClick={() => setIsAsking(true)}
          className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-left transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="text-[13px] font-medium text-stone-700">Test code {useTestCode ? "on" : "off"}</span>
          <span
            aria-hidden="true"
            className={`relative h-5 w-9 rounded-full transition-colors ${useTestCode ? "bg-amber-500" : "bg-stone-300"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${useTestCode ? "translate-x-4" : ""}`}
            />
          </span>
        </button>
      }
    >
      <div className="px-4 pt-1 pb-4 text-[13px] leading-relaxed text-stone-600 sm:px-5">
        {useTestCode ? (
          <p>
            <span className="font-semibold text-amber-700">Testing:</span> everyone logs in with the fixed test code
            and no SMS is sent. Anyone who knows the code can log in as any owner.
          </p>
        ) : (
          <p>Owners and customers get a real code by SMS. Each SMS costs money.</p>
        )}
        {canSendSms ? (
          <p className="mt-1 tabular-nums text-stone-500">
            SMS wallet: {smsBalance === null ? "could not check" : rupees(smsBalance)} · at most {smsPerDay} SMS a day
          </p>
        ) : (
          <p className="mt-1 text-stone-500">SMS is not set up on the server, so only the test code works.</p>
        )}
      </div>

      <ConfirmDialog
        isOpen={isAsking}
        title={useTestCode ? "Turn on real SMS codes?" : "Turn on the test code?"}
        confirmLabel={useTestCode ? "Use SMS" : "Use test code"}
        confirmVariant={useTestCode ? "dark" : "danger"}
        busy={busy}
        onConfirm={change}
        onClose={() => setIsAsking(false)}
      >
        {useTestCode
          ? "Every login sends an SMS, which costs money from the SMS wallet. The test code stops working at once."
          : "No SMS is sent, and the fixed test code works for every number. Anyone who knows it can log in as any owner. Use it only for testing, and turn it off after."}
      </ConfirmDialog>
    </Panel>
  );
}
