"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { SmoothHeight } from "@/components/ui/motion";
import { PhoneField } from "@/components/ui/phone-field";
import { ApiError } from "@/lib/api";
import {
  joinAsNew,
  joinShop,
  requestCustomerOtp,
  type JoinSource,
  type PublicShop,
  type VisitResult,
} from "@/lib/customer-api";
import { hideMessage, showError, showSuccess } from "@/lib/notify";
import { formatPhone, isPhone } from "@/lib/phone";
import { LoyaltyCard } from "./loyalty-card";
import { OtpForm } from "./otp-form";

interface Props {
  shop: PublicShop;
  source: JoinSource;
  /** Set when the visitor is already logged in: joining is then one tap. */
  customerName: string | null;
  onDone: (result: VisitResult) => void;
}

export function JoinFlow({ shop, source, customerName, onDone }: Props) {
  return (
    <div className="stagger space-y-4">
      <LoyaltyCard shop={shop} count={0}>
        <h1 className="font-bold text-balance break-words">
          <span className="block text-[13px] font-medium text-stone-300">
            After {shop.visitsRequired} visits get
          </span>
          <span className="mt-0.5 block text-xl leading-tight tracking-tight text-[#fdba74]">
            {shop.rewardText} FREE 🎉
          </span>
        </h1>
      </LoyaltyCard>
      <section className="rounded-3xl border border-stone-200/90 bg-white p-4 shadow-[0_12px_30px_-18px_rgba(28,25,23,0.22)]">
        <SmoothHeight>
          {customerName ? (
            <OneTapJoin shop={shop} source={source} name={customerName} onDone={onDone} />
          ) : (
            <JoinForm shop={shop} source={source} onDone={onDone} />
          )}
        </SmoothHeight>
      </section>
    </div>
  );
}

function OneTapJoin({
  shop,
  source,
  name,
  onDone,
}: Omit<Props, "customerName"> & { name: string }) {
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true);
    try {
      onDone(await joinShop(shop.id, source));
    } catch (err) {
      showError(err);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-700">Hello {name}, add this shop to your cards?</p>
      <Button busy={busy} onClick={join} className="w-full">
        Join
      </Button>
    </div>
  );
}

type Step = "details" | "exists" | "otp";

function JoinForm({ shop, source, onDone }: Omit<Props, "customerName">) {
  const [step, setStep] = useState<Step>("details");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});

  /** Wraps a setter so that editing a field also clears its old error. */
  const edit = (field: string, set: (value: string) => void) => (value: string) => {
    set(value);
    setFields((old) => ({ ...old, [field]: "" }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    if (!name.trim()) problems.name = "Enter your name.";
    if (!isPhone(phone)) problems.phone = "Enter a correct 10-digit mobile number.";
    setFields(problems);
    const [problem] = Object.values(problems);
    if (problem) return showError(problem);

    setBusy(true);
    try {
      const result = await joinAsNew({ shopId: shop.id, source, name, phone });
      hideMessage(); // an old error must not stay above the good news
      onDone(result);
      return;
    } catch (err) {
      if (err instanceof ApiError && err.code === "PHONE_EXISTS") {
        setStep("exists");
      } else {
        showError(err);
        if (err instanceof ApiError) setFields(err.fields);
      }
    }
    setBusy(false);
  }

  async function sendOtp() {
    setBusy(true);
    try {
      await requestCustomerOtp(phone);
      setStep("otp");
      showSuccess(`OTP sent to +91 ${formatPhone(phone)}.`);
    } catch (err) {
      showError(err);
    }
    setBusy(false);
  }

  const changeNumber = () => setStep("details");

  if (step === "otp") {
    return (
      <OtpForm
        phone={phone}
        onChangeNumber={changeNumber}
        onVerified={async () => onDone(await joinShop(shop.id, source))}
      />
    );
  }

  if (step === "exists") {
    return (
      <div className="animate-fade space-y-4">
        <p role="alert" className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          <strong className="block tabular-nums">+91 {formatPhone(phone)}</strong>
          This number is already registered. Verify with OTP, or check your number.
        </p>
        <Button busy={busy} onClick={sendOtp} className="w-full">
          Get OTP
        </Button>
        <Button variant="secondary" disabled={busy} onClick={changeNumber} className="w-full">
          Change number
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="animate-fade space-y-4">
      <div>
        <h2 className="text-base font-bold tracking-tight text-stone-900">Get your free card</h2>
        <p className="mt-0.5 text-[13px] text-stone-600">No app and no password needed.</p>
      </div>
      <TextField
        label="Your name"
        value={name}
        onChange={edit("name", setName)}
        error={fields.name}
        placeholder="e.g. Rahul Das"
        autoComplete="name"
        maxLength={100}
      />
      <div className="space-y-2">
        <PhoneField
          label="Mobile number"
          value={phone}
          onChange={edit("phone", setPhone)}
          error={fields.phone}
        />
        <NumberNote phone={phone} />
      </div>
      <Button type="submit" busy={busy} className="w-full">
        {source === "scan" ? "Join and count my visit" : "Join"}
      </Button>
    </form>
  );
}

/** The number is typed only once, so it is shown again in big digits to check. */
function NumberNote({ phone }: { phone: string }) {
  return (
    <div
      aria-live="polite"
      className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[13px] text-amber-950"
    >
      {isPhone(phone) ? (
        <p>
          Is this number correct?
          <strong className="mt-0.5 block text-lg leading-tight tracking-wide tabular-nums">
            +91 {formatPhone(phone)}
          </strong>
        </p>
      ) : (
        <p>⚠️ Your visits are saved with this number. Please enter it correctly.</p>
      )}
    </div>
  );
}
