"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, inputClass } from "@/components/ui/field";
import { Reveal } from "@/components/ui/motion";
import { ApiError } from "@/lib/api";
import { uploadOfferImage } from "@/lib/image";
import { showError, showSuccess } from "@/lib/notify";
import {
  getAudience,
  getOfferQuota,
  sendOffer,
  type AudienceCount,
  type OfferAudience,
  type OfferQuota,
} from "@/lib/owner-api";
import { formatDateTime } from "@/lib/time";
import { AutoMessages } from "./auto-messages";
import { PageHeader } from "./page-header";
import { OfferResultList } from "./offer-results";
import { useOwner } from "./owner-context";
import { PlanNotice } from "./plan-notice";

interface AudienceOption {
  value: OfferAudience;
  title: string;
  subtitle: string;
  icon: ReactNode;
}

const AUDIENCES: AudienceOption[] = [
  {
    value: "all",
    title: "All customers",
    subtitle: "Everyone who joined your shop",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className="h-4.5 w-4.5" aria-hidden="true">
        <circle cx="8" cy="7" r="2.5" />
        <path strokeLinecap="round" d="M3.5 16a4.5 4.5 0 0 1 9 0" />
        <circle cx="14.5" cy="8" r="1.75" />
        <path strokeLinecap="round" d="M14 12.75a3.25 3.25 0 0 1 2.75 3.25" />
      </svg>
    ),
  },
  {
    value: "inactive",
    title: "Not visited recently",
    subtitle: "Bring back customers who are away",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className="h-4.5 w-4.5" aria-hidden="true">
        <circle cx="10" cy="10" r="6.5" />
        <path strokeLinecap="round" d="M10 6.5V10l2.5 1.5" />
      </svg>
    ),
  },
  {
    value: "one_away",
    title: "1 visit from free item",
    subtitle: "Almost reached their reward",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className="h-4.5 w-4.5" aria-hidden="true">
        <rect x="3.5" y="8" width="13" height="8" rx="1.75" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 8h15M10 8v8M10 8C8.5 8 7 6.8 7 5.5S8 3.5 9.2 4.3L10 5l.8-.7C12 3.5 13 4.2 13 5.5S11.5 8 10 8Z" />
      </svg>
    ),
  },
];

const DAY_OPTIONS = [7, 15, 30, 60];
const BODY_MAX = 200;
/** Up to this many offers a month are shown as separate blocks, more as one bar. */
const MAX_BLOCKS = 12;

const customers = (n: number) => `${n} ${n === 1 ? "customer" : "customers"}`;
const offers = (n: number) => `${n} ${n === 1 ? "offer" : "offers"}`;
/** Guards against a missing number (an older server answer) showing as "NaN". */
const num = (n: number | undefined) => (Number.isFinite(n) ? (n as number) : 0);

export function SendOffer() {
  const { shop } = useOwner();
  const [quota, setQuota] = useState<OfferQuota | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [audience, setAudience] = useState<OfferAudience>("all");
  const [days, setDays] = useState(15);
  const [count, setCount] = useState<AudienceCount | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [sentOffers, setSentOffers] = useState(0);

  useEffect(() => {
    let active = true;
    getOfferQuota(shop.id).then(
      (q) => active && setQuota(q),
      (err) => active && showError(err),
    );
    return () => {
      active = false;
    };
  }, [shop.id]);

  useEffect(() => {
    let active = true;
    getAudience(shop.id, audience, days).then(
      (c) => active && setCount(c),
      (err) => active && showError(err),
    );
    return () => {
      active = false;
    };
  }, [shop.id, audience, days]);

  async function pickImage(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      setImageUrl(await uploadOfferImage(file));
    } catch (err) {
      showError(err);
    }
    input.value = ""; // lets the same file be chosen again
    setUploading(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    if (!title.trim()) problems.title = "Enter a title.";
    if (!body.trim()) problems.body = "Enter a message.";
    setFields(problems);
    const [problem] = Object.values(problems);
    if (problem) return showError(problem);
    if (count) setIsAsking(true);
  }

  async function send() {
    if (!count) return;
    setBusy(true);
    try {
      setQuota(await sendOffer(shop.id, { title, body, imageUrl, audience, days }));
      showSuccess(`Your offer is on its way to ${customers(count.reachable)}.`);
      setSentOffers((n) => n + 1);
      setTitle("");
      setBody("");
      setImageUrl(null);
    } catch (err) {
      showError(err);
      if (err instanceof ApiError) setFields(err.fields);
    }
    setBusy(false);
    setIsAsking(false);
  }

  const isUsedUp = quota !== null && !quota.canSend;
  const hasPreview = title.trim() !== "" || body.trim() !== "" || imageUrl !== null;

  return (
    <div className="stagger space-y-4">
      <PageHeader title="Send offer" />

      {shop.plan.status === "stopped" && <PlanNotice plan={shop.plan} />}

      <LimitCard quota={quota} />

      <form
        onSubmit={submit}
        noValidate
        className="space-y-5 rounded-3xl border border-stone-200/90 bg-white p-4 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)] sm:p-6"
      >
        <ConfirmDialog
          isOpen={isAsking}
          title="Send this offer now?"
          confirmLabel="Send offer"
          busy={busy}
          onConfirm={send}
          onClose={() => setIsAsking(false)}
        >
          It goes to <strong className="font-semibold text-stone-900">{customers(count?.reachable ?? 0)}</strong>. You
          cannot take it back.
        </ConfirmDialog>

        <Step number={1} title="Write your offer">
          <div className="space-y-4">
            <Field label="Title" error={fields.title}>
              {(a11y) => (
                <input
                  {...a11y}
                  type="text"
                  placeholder="Example: Today only!"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fields.title) setFields((f) => ({ ...f, title: "" }));
                  }}
                  maxLength={50}
                  className={inputClass}
                />
              )}
            </Field>

            <Field label="Message" error={fields.body}>
              {(a11y) => (
                <div className="relative">
                  <textarea
                    {...a11y}
                    placeholder="Write a short offer message for your customers…"
                    value={body}
                    onChange={(e) => {
                      setBody(e.target.value);
                      if (fields.body) setFields((f) => ({ ...f, body: "" }));
                    }}
                    maxLength={BODY_MAX}
                    rows={3}
                    className={`${inputClass} py-3 pb-8`}
                  />
                  <span className="pointer-events-none absolute right-3 bottom-2.5 text-[11px] font-medium tabular-nums text-stone-400">
                    {body.length}/{BODY_MAX}
                  </span>
                </div>
              )}
            </Field>

            <div>
              <p className="mb-2 text-sm font-medium text-stone-800">
                Picture <span className="font-normal text-stone-400">(optional)</span>
              </p>
              {imageUrl ? (
                <div className="animate-fade flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-xl border border-stone-200 bg-white object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                    <label className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 focus-within:outline-2 focus-within:outline-brand">
                      {uploading ? "Uploading…" : "Change"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={pickImage}
                        disabled={uploading}
                        className="sr-only"
                      />
                    </label>
                    {!uploading && (
                      <button
                        type="button"
                        onClick={() => setImageUrl(null)}
                        className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-xl px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-stone-300 px-3.5 py-3 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-within:outline-2 focus-within:outline-brand">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4.5 w-4.5" aria-hidden="true">
                      <rect x="3" y="4" width="14" height="12" rx="2" />
                      <circle cx="7.5" cy="8.5" r="1.25" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 14 3.5-3.5 2.5 2.5 2-2 3 3" />
                    </svg>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-stone-900">
                      {uploading ? "Uploading picture…" : "Add a picture"}
                    </span>
                    <span className="block text-[11px] text-stone-500">JPG, PNG or WebP</span>
                  </span>
                  <span className="shrink-0 text-lg leading-none text-stone-400" aria-hidden="true">
                    +
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={pickImage}
                    disabled={uploading}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>
        </Step>

        <Step number={2} title="Choose who gets it">
          <fieldset>
            <legend className="sr-only">Send to</legend>
            <div className="overflow-hidden rounded-2xl border border-stone-200/90">
              {AUDIENCES.map((item, index) => {
                const selected = audience === item.value;
                return (
                  <div key={item.value} className={index > 0 ? "border-t border-stone-200/80" : ""}>
                    <label
                      className={`flex cursor-pointer items-center gap-3 px-3.5 py-3 transition-colors has-focus-visible:bg-stone-50 ${
                        selected ? "bg-stone-50" : "hover:bg-stone-50/70"
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          selected ? "bg-[#2d2521] text-white" : "bg-stone-100 text-stone-500"
                        }`}
                      >
                        {item.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-stone-900 sm:text-sm">
                          {item.title}
                        </span>
                        <span className="block text-[11px] text-stone-500">{item.subtitle}</span>
                      </span>
                      <input
                        type="radio"
                        name="audience"
                        checked={selected}
                        onChange={() => setAudience(item.value)}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          selected ? "border-[#2d2521] bg-[#2d2521]" : "border-stone-300 bg-white"
                        }`}
                        aria-hidden="true"
                      >
                        {selected && (
                          <svg viewBox="0 0 20 20" fill="none" stroke="white" strokeWidth="2.6" className="h-3 w-3">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m5 10.5 3.2 3L15 6.5" />
                          </svg>
                        )}
                      </span>
                    </label>

                    {item.value === "inactive" && (
                      <Reveal isOpen={selected}>
                        <div className="bg-stone-50 px-3.5 pb-3.5">
                          <span className="mb-2 block text-[11px] font-medium text-stone-500">
                            Not visited for at least
                          </span>
                          <div className="grid grid-cols-4 gap-1 rounded-xl bg-stone-200/60 p-1">
                            {DAY_OPTIONS.map((n) => {
                              const active = days === n;
                              return (
                                <button
                                  key={n}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => setDays(n)}
                                  className={`min-h-8 cursor-pointer rounded-lg text-xs font-semibold tabular-nums transition-all ${
                                    active
                                      ? "bg-white text-stone-900 shadow-2xs"
                                      : "text-stone-500 hover:text-stone-800"
                                  }`}
                                >
                                  {n} days
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </Reveal>
                    )}
                  </div>
                );
              })}
            </div>
          </fieldset>
        </Step>

        <Reveal isOpen={hasPreview} gap={20}>
          <div className="space-y-2">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Customers will see
            </span>
            <div className="rounded-[1.35rem] bg-stone-100 p-2">
              <div className="flex items-start gap-2.5 rounded-2xl bg-white p-3 shadow-2xs">
                <ShopLogo name={shop.name} url={shop.logoUrl} className="h-9 w-9 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[11px] font-medium text-stone-500">{shop.name}</p>
                    <span className="shrink-0 text-[10px] text-stone-400">now</span>
                  </div>
                  <p className="text-xs font-semibold break-words text-stone-900">
                    {title.trim() || "Offer title"}
                  </p>
                  {body.trim() && (
                    <p className="mt-0.5 line-clamp-2 text-xs break-words text-stone-600">{body}</p>
                  )}
                </div>
                {imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                )}
              </div>
            </div>
          </div>
        </Reveal>

        <div className="space-y-3 border-t border-stone-200/80 pt-4">
          {count && (
            <div className="animate-fade flex items-center justify-between gap-3 text-xs">
              <span className="text-stone-500">
                {customers(count.members)} in this group
              </span>
              <span className="text-right text-stone-700">
                Reaches <strong className="font-bold tabular-nums text-stone-900">{count.reachable}</strong>
                <span className="text-stone-400"> · notifications on</span>
              </span>
            </div>
          )}

          <Button
            type="submit"
            disabled={uploading || isUsedUp || !count || count.reachable === 0}
            className="w-full"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
              <path d="M3.105 2.288a.75.75 0 0 0-.826.95l1.414 4.926A1.5 1.5 0 0 0 5.135 9.25h6.115a.75.75 0 0 1 0 1.5H5.135a1.5 1.5 0 0 0-1.442 1.086l-1.414 4.926a.75.75 0 0 0 .826.95 28.897 28.897 0 0 0 15.293-7.155.75.75 0 0 0 0-1.114A28.897 28.897 0 0 0 3.105 2.288Z" />
            </svg>
            Send offer now
          </Button>
          {count && count.reachable === 0 && (
            <p className="text-center text-[11px] text-stone-500">
              Nobody in this group has notifications on yet.
            </p>
          )}
        </div>
      </form>

      <AutoMessages />

      <OfferResultList sentOffers={sentOffers} />
    </div>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-100 text-[11px] font-bold tabular-nums text-stone-600">
          {number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** How many offers the shop can still send. */
function LimitCard({ quota }: { quota: OfferQuota | null }) {
  if (!quota) {
    return <div className="h-[6.5rem] animate-pulse rounded-3xl border border-stone-200/70 bg-white/80" />;
  }

  const perMonth = num(quota.perMonth);
  const perDay = num(quota.perDay);
  const usedMonth = num(quota.usedMonth);
  const usedToday = num(quota.usedToday);
  const extra = num(quota.extra);
  const monthLeft = Math.max(0, perMonth - usedMonth);
  const isUsedUp = !quota.canSend;
  const hasLimits = !quota.stopped && !quota.unlimited;

  let headline: ReactNode;
  let note = "";
  if (quota.stopped) {
    headline = "Offers are turned off";
    note = "Please contact AddaPass to send offers again. Free item alerts still go out.";
  } else if (quota.unlimited) {
    headline = "No limit";
    note = "Send offers any time.";
  } else if (isUsedUp) {
    headline = "Limit reached";
    note = quota.nextAt ? `Next offer: ${formatDateTime(quota.nextAt)}` : "No offers left.";
  } else {
    headline = (
      <>
        <span className="text-2xl font-bold tabular-nums">{monthLeft}</span>
        <span className="text-sm font-medium text-stone-500"> of {perMonth} left</span>
      </>
    );
  }

  const status = quota.stopped
    ? { label: "Turned off", dot: "bg-red-500", text: "text-red-700" }
    : isUsedUp
      ? { label: "Wait", dot: "bg-amber-500", text: "text-amber-800" }
      : { label: "Ready", dot: "bg-emerald-500", text: "text-emerald-700" };

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-[11px] font-medium text-stone-500">
            {hasLimits ? "Offers in 30 days" : "Offer limit"}
          </span>
          <p className="mt-0.5 text-base font-semibold text-stone-900">{headline}</p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold ${status.text}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} aria-hidden="true" />
          {status.label}
        </span>
      </div>

      {hasLimits && perMonth > 0 && (
        <div className="mt-3" aria-hidden="true">
          {perMonth <= MAX_BLOCKS ? (
            <div className="flex gap-1">
              {Array.from({ length: perMonth }, (_, i) => (
                <span
                  key={i}
                  className={`h-2 flex-1 rounded-full transition-colors duration-500 ${
                    i < monthLeft ? "bg-[#2d2521]" : "bg-stone-200"
                  }`}
                />
              ))}
            </div>
          ) : (
            <div className="h-2 overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-[#2d2521] transition-[width] duration-500"
                style={{ width: `${(monthLeft / perMonth) * 100}%` }}
              />
            </div>
          )}
        </div>
      )}

      {note && <p className="mt-1.5 text-xs leading-relaxed text-stone-500">{note}</p>}

      {hasLimits && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-stone-100 pt-2.5 text-[11px] text-stone-500">
          <span className="tabular-nums">
            Today: {Math.min(usedToday, perDay)} of {perDay} sent
          </span>
          {extra > 0 && (
            <span className="font-semibold text-stone-800">
              + {offers(extra)} extra from AddaPass
            </span>
          )}
        </div>
      )}
    </section>
  );
}
