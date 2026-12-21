"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { customerLogin, requestCustomerOtp } from "@/lib/customer-api";
import { hideMessage, showError, showSuccess } from "@/lib/notify";
import { formatPhone } from "@/lib/phone";

const RESEND_SECONDS = 30;

interface Options {
  phone: string;
  /** Runs after a correct OTP, while the button still shows "Please wait…". */
  onVerified: () => Promise<void>;
  /** Seconds until the OTP can be sent again, when one was sent just before. */
  startSeconds?: number;
  /** Checks the code. Leave out to log in with it. */
  submitCode?: (code: string) => Promise<void>;
  /** The shop being joined, sent with a new OTP. */
  shopId?: string;
}

/** Sends an OTP to a customer's number and checks it. */
export function useOtp({ phone, onVerified, startSeconds = 0, submitCode, shopId }: Options) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [isWrong, setIsWrong] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(startSeconds);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  /** Returns true when the action worked. */
  async function run(action: () => Promise<void>): Promise<boolean> {
    setBusy(true);
    setIsWrong(false);
    let isDone = true;
    try {
      await action();
    } catch (err) {
      isDone = false;
      if (err instanceof ApiError && err.code === "WRONG_OTP") setIsWrong(true);
      showError(err);
    }
    setBusy(false);
    return isDone;
  }

  return {
    code,
    busy,
    isWrong,
    secondsLeft,
    changeCode(value: string) {
      setCode(value);
      setIsWrong(false);
    },
    send: () =>
      run(async () => {
        await requestCustomerOtp(phone, shopId);
        setCode("");
        setSecondsLeft(RESEND_SECONDS);
        showSuccess(`OTP sent to +91 ${formatPhone(phone)}.`);
      }),
    async verify() {
      if (code.length !== 4) {
        setIsWrong(true);
        showError("Enter the 4-digit OTP.");
        return;
      }
      await run(async () => {
        await (submitCode ? submitCode(code) : customerLogin(phone, code));
        hideMessage();
        await onVerified();
      });
    },
  };
}

export type Otp = ReturnType<typeof useOtp>;
