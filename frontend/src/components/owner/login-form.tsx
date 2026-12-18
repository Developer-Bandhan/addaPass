"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { OtpInput } from "@/components/ui/otp-input";
import { PhoneField } from "@/components/ui/phone-field";
import { ApiError } from "@/lib/api";
import { showError, showSuccess } from "@/lib/notify";
import { getMe, login, requestOtp, signup } from "@/lib/owner-api";
import { formatPhone, isPhone } from "@/lib/phone";

type Step = "phone" | "otp" | "name";

const RESEND_SECONDS = 30;

/** Back to the ticket that was scanned before the login, or to the dashboard. */
function nextPage(): string {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return /^\/owner\/(plan|free\/[\w-]+)$/.test(next) ? next : "/owner";
}

/**
 * A full page load instead of router.replace: Next.js keeps visited pages in memory, and the
 * number and OTP typed here must not be there when someone logs out later.
 */
const openDashboard = () => window.location.replace(nextPage());

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [signupToken, setSignupToken] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  /** Gives the input a red border. The message itself is a toast. */
  const [isWrong, setIsWrong] = useState(false);

  // Someone who is already logged in goes straight to the dashboard.
  useEffect(() => {
    getMe().then(
      () => router.replace(nextPage()),
      () => { },
    );
  }, [router]);

  // Countdown before allowing another OTP request.
  useEffect(() => {
    if (step !== "otp" || cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [step, cooldown]);

  function goTo(next: Step) {
    setStep(next);
    setCode("");
    setIsWrong(false);
  }

  function reject(message: string) {
    setIsWrong(true);
    showError(message);
  }

  /** Runs one server action, with the busy state and error message handled. */
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setIsWrong(false);
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiError && err.code === "SIGNUP_EXPIRED") goTo("phone");
      else if (err instanceof ApiError && err.status === 400) setIsWrong(true);
      showError(err);
    }
    setBusy(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (step === "phone") {
      if (!isPhone(phone)) return reject("Enter a correct 10-digit mobile number.");
      return run(async () => {
        await requestOtp(phone);
        setCooldown(RESEND_SECONDS);
        goTo("otp");
        showSuccess(`OTP sent to +91 ${formatPhone(phone)}.`);
      });
    }
    if (step === "otp") {
      if (code.length !== 4) return reject("Enter the 4-digit OTP.");
      return run(async () => {
        const result = await login(phone, code);
        if (result.isNew) {
          setSignupToken(result.signupToken);
          goTo("name");
        } else {
          openDashboard();
        }
      });
    }
    if (!name.trim()) return reject("Enter your name.");
    return run(async () => {
      await signup(signupToken, name);
      openDashboard();
    });
  }

  const totalSteps = step === "name" ? 3 : 2;
  const activeStep = step === "phone" ? 1 : step === "otp" ? 2 : 3;

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Step {activeStep} of {totalSteps}
          </span>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: totalSteps }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${i + 1 <= activeStep ? "w-6 bg-brand" : "w-3 bg-stone-200"
                  }`}
              />
            ))}
          </div>
        </div>

        <div key={step} className="animate-fade">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            {step === "phone"
              ? "Shop owner login"
              : step === "otp"
                ? "Verify your number"
                : "Create your account"}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-stone-600">
            {step === "phone"
              ? "Enter your mobile number to manage your shop and loyalty cards."
              : step === "otp"
                ? "Enter the 4-digit OTP sent to your mobile number."
                : "Your number is verified. Tell us your name to get started."}
          </p>
        </div>
      </div>

      {step === "phone" && (
        <PhoneField
          label="Mobile number"
          hint="Use the 10-digit number linked to your shop."
          value={phone}
          onChange={(val) => {
            setIsWrong(false);
            setPhone(val);
          }}
          hasError={isWrong}
          autoFocus
        />
      )}

      {step === "otp" && (
        <div className="animate-rise space-y-5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/80 px-3.5 py-2.5">
            <div className="min-w-0">
              <span className="block text-xs text-stone-500">OTP sent to</span>
              <strong className="block truncate text-sm font-semibold tabular-nums text-stone-900">
                +91 {formatPhone(phone)}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => goTo("phone")}
              disabled={busy}
              className="min-h-9 shrink-0 rounded-lg px-2.5 text-sm font-semibold text-brand transition-colors hover:bg-brand/10 disabled:opacity-50"
            >
              Change
            </button>
          </div>

          <OtpInput
            value={code}
            onChange={(val) => {
              setIsWrong(false);
              setCode(val);
            }}
            disabled={busy}
            hasError={isWrong}
            autoFocus
          />
        </div>
      )}

      {step === "name" && (
        <div className="animate-rise space-y-5">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm text-emerald-900">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                clipRule="evenodd"
              />
            </svg>
            <span className="tabular-nums font-medium">Verified: +91 {formatPhone(phone)}</span>
          </div>

          <TextField
            label="Your name"
            placeholder="e.g. Rajesh Sharma"
            value={name}
            onChange={(val) => {
              setIsWrong(false);
              setName(val);
            }}
            autoComplete="name"
            maxLength={100}
            hasError={isWrong}
            autoFocus
          />
        </div>
      )}

      <div className="space-y-2.5 pt-1">
        <Button type="submit" busy={busy} className="w-full">
          {step === "phone" ? "Get OTP" : step === "otp" ? "Verify & log in" : "Create account"}
        </Button>

        {step === "otp" && (
          <Button
            variant="secondary"
            disabled={busy || cooldown > 0}
            className="w-full"
            onClick={() =>
              run(async () => {
                await requestOtp(phone);
                setCooldown(RESEND_SECONDS);
                showSuccess("OTP sent again.");
              })
            }
          >
            {cooldown > 0 ? `Send OTP again in ${cooldown}s` : "Send OTP again"}
          </Button>
        )}
      </div>
    </form>
  );
}
