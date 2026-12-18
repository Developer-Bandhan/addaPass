"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/motion";
import { OtpInput } from "@/components/ui/otp-input";
import { PhoneField } from "@/components/ui/phone-field";
import { useOtp } from "@/hooks/use-otp";
import { showError } from "@/lib/notify";
import { isPhone } from "@/lib/phone";
import { ResendButton } from "./otp-form";

/** Number and OTP on one page. The OTP boxes open between the number and the button. */
export function CustomerLogin({ onLoggedIn }: { onLoggedIn: () => Promise<void> }) {
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [isPhoneWrong, setIsPhoneWrong] = useState(false);
  const otp = useOtp({ phone, onVerified: onLoggedIn });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (otp.busy) return;
    if (otpSent) return otp.verify();
    if (!isPhone(phone)) {
      setIsPhoneWrong(true);
      return showError("Enter a correct 10-digit mobile number.");
    }
    if (await otp.send()) setOtpSent(true);
  }

  function changePhone(value: string) {
    if (otp.busy) return;
    setPhone(value);
    setIsPhoneWrong(false);
    setOtpSent(false); // the OTP belongs to the old number
  }

  return (
    // As high as the screen under the logo, so the help text is at the bottom.
    <div className="stagger flex min-h-[calc(100dvh-5.5rem)] flex-col pt-4">
      <div className="text-center">
        <h1 className="text-xl leading-tight font-bold tracking-tight text-stone-900">
          Log in to see your cards
        </h1>
        <p className="mt-1 text-sm text-balance text-stone-600">
          Use the mobile number you gave at the shop.
        </p>
      </div>

      <form onSubmit={submit} noValidate className="mt-6">
        <PhoneField
          label="Mobile number"
          value={phone}
          hasError={isPhoneWrong}
          onChange={changePhone}
        />
        <Reveal isOpen={otpSent} delay={0.12}>
          <p className="pt-5 pb-3 text-center text-sm font-medium text-stone-800">
            Enter the 4-digit OTP
          </p>
          <div className="pb-1">
            <OtpInput
              value={otp.code}
              onChange={otp.changeCode}
              disabled={otp.busy}
              hasError={otp.isWrong}
              autoFocus
            />
          </div>
        </Reveal>
        <Button type="submit" busy={otp.busy} className="mt-4 w-full">
          <span key={otpSent ? "continue" : "get"} className="animate-fade">
            {otpSent ? "Continue" : "Get OTP"}
          </span>
        </Button>
        <Reveal isOpen={otpSent} delay={0.12}>
          <div className="pt-2">
            <ResendButton otp={otp} />
          </div>
        </Reveal>
      </form>

      <p className="mt-auto pt-8 pb-2 text-center text-[13px] text-balance text-stone-600">
        <strong className="block font-semibold text-stone-900">No card yet?</strong>
        Scan the QR at a shop to get your first card.
      </p>
    </div>
  );
}
