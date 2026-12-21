"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { OtpInput } from "@/components/ui/otp-input";
import { useOtp, type Otp } from "@/hooks/use-otp";
import { formatPhone } from "@/lib/phone";

interface Props {
  phone: string;
  onChangeNumber: () => void;
  /** Runs after a correct OTP, while the button still shows "Please wait…". */
  onVerified: () => Promise<void>;
  /** Checks the code. Leave out to log in with it. */
  submitCode?: (code: string) => Promise<void>;
  /** The shop being joined, sent with a new OTP. */
  shopId?: string;
}

/** Enter the OTP that was just sent to `phone`. */
export function OtpForm({ phone, onChangeNumber, onVerified, submitCode, shopId }: Props) {
  const otp = useOtp({ phone, onVerified, startSeconds: 30, submitCode, shopId });

  function submit(event: FormEvent) {
    event.preventDefault();
    otp.verify();
  }

  return (
    <form onSubmit={submit} noValidate className="animate-fade space-y-6">
      <div className="text-center">
        <h2 className="text-xl leading-tight font-bold tracking-tight text-stone-900">
          Enter the OTP
        </h2>
        <p className="mt-1.5 text-sm text-stone-600">
          Sent to{" "}
          <strong className="font-semibold whitespace-nowrap text-stone-900 tabular-nums">
            +91 {formatPhone(phone)}
          </strong>
          <button
            type="button"
            onClick={onChangeNumber}
            disabled={otp.busy}
            className="-my-3 ml-0.5 min-h-11 cursor-pointer px-1.5 font-semibold text-brand underline-offset-4 hover:underline disabled:opacity-50"
          >
            Change
          </button>
        </p>
      </div>
      <OtpInput
        value={otp.code}
        onChange={otp.changeCode}
        disabled={otp.busy}
        hasError={otp.isWrong}
        autoFocus
      />
      <div className="space-y-2">
        <Button type="submit" busy={otp.busy} className="w-full">
          Continue
        </Button>
        <ResendButton otp={otp} />
      </div>
    </form>
  );
}

export function ResendButton({ otp }: { otp: Otp }) {
  return (
    <button
      type="button"
      disabled={otp.busy || otp.secondsLeft > 0}
      className="min-h-11 w-full cursor-pointer rounded-xl text-sm font-medium text-stone-700 tabular-nums transition-colors hover:bg-stone-100 disabled:cursor-default disabled:text-stone-500 disabled:hover:bg-transparent"
      onClick={otp.send}
    >
      {otp.secondsLeft > 0 ? `Send OTP again in ${otp.secondsLeft}s` : "Send OTP again"}
    </button>
  );
}
