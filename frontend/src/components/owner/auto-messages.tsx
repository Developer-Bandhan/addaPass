"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/load-failed";
import { Reveal } from "@/components/ui/motion";
import { errorMessage } from "@/lib/api";
import { showError, showSuccess } from "@/lib/notify";
import {
  COMEBACK_DAYS,
  getComeback,
  getRewardAlerts,
  saveComeback,
  saveRewardAlerts,
  type Comeback,
  type ComebackDays,
  type RewardAlert,
  type RewardAlertKey,
  type RewardAlerts,
} from "@/lib/owner-api";
import { useOwner } from "./owner-context";

const customers = (n: number) => `${n} ${n === 1 ? "customer" : "customers"}`;

interface Settings {
  comeback: Comeback;
  alerts: RewardAlerts;
}

const REWARD_ROWS: { key: RewardAlertKey; title: string; canTurnOff: boolean }[] = [
  { key: "two", title: "2 visits left", canTurnOff: true },
  { key: "one", title: "1 visit left", canTurnOff: true },
  { key: "ready", title: "Reward is ready", canTurnOff: false },
];

const sameText = (a: { title: string; body: string }, b: { title: string; body: string }) =>
  a.title.trim() === b.title && a.body.trim() === b.body;

const isAlertsChanged = (form: RewardAlerts, saved: RewardAlerts) =>
  REWARD_ROWS.some(({ key }) => form[key].on !== saved[key].on || !sameText(form[key], saved[key]));

const isComebackChanged = (form: Comeback, saved: Comeback) =>
  form.days !== saved.days || !sameText(form, saved);

/** Messages the app sends by itself: reward reminders, and "We miss you". The owner sets them once. */
export function AutoMessages() {
  const { shop } = useOwner();
  const [saved, setSaved] = useState<Settings | null>(null);
  const [form, setForm] = useState<Settings | null>(null);
  const [away, setAway] = useState<Record<ComebackDays, number> | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [isRewardsOpen, setIsRewardsOpen] = useState(false);
  // The days shown while it is off, so turning it on starts with a sensible choice.
  const [lastDays, setLastDays] = useState<ComebackDays>(14);

  useEffect(() => {
    let active = true;
    Promise.all([getComeback(shop.id), getRewardAlerts(shop.id)]).then(
      ([found, alerts]) => {
        if (!active) return;
        const settings = { comeback: found.comeback, alerts };
        setSaved(settings);
        setForm(settings);
        setAway(found.away);
        if (found.comeback.days) setLastDays(found.comeback.days);
      },
      (err) => active && setError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [shop.id, attempt]);

  if (!form || !saved) {
    if (error) {
      return (
        <LoadFailed
          message={error}
          onRetry={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        />
      );
    }
    return <div className="h-40 animate-pulse rounded-3xl border border-stone-200/70 bg-white/80" />;
  }

  const { comeback, alerts } = form;
  const isOn = comeback.days !== null;
  const alertsChanged = isAlertsChanged(alerts, saved.alerts);
  const comebackChanged = isComebackChanged(comeback, saved.comeback);

  const setComeback = (values: Partial<Comeback>) =>
    setForm({ ...form, comeback: { ...comeback, ...values } });
  const setAlert = (key: RewardAlertKey, values: Partial<RewardAlert>) =>
    setForm({ ...form, alerts: { ...alerts, [key]: { ...alerts[key], ...values } } });
  const clearProblem = (name: string) =>
    problems[name] && setProblems((p) => ({ ...p, [name]: "" }));

  const rewardSummary = REWARD_ROWS.filter(({ key }) => alerts[key].on)
    .map(({ title }) => title.replace(" left", "").replace("Reward is ready", "ready"))
    .join(", ");

  async function save() {
    if (!form || !saved) return;
    const found: Record<string, string> = {};
    const check = (name: string, text: { title: string; body: string }) => {
      if (!text.title.trim()) found[`${name}.title`] = "Enter a title.";
      if (!text.body.trim()) found[`${name}.body`] = "Enter a message.";
    };
    REWARD_ROWS.forEach(({ key }) => check(key, form.alerts[key]));
    check("comeback", form.comeback);
    setProblems(found);
    const [problem] = Object.values(found);
    if (problem) {
      if (Object.keys(found).some((name) => name !== "comeback.title" && name !== "comeback.body")) {
        setIsRewardsOpen(true);
      }
      return showError(problem);
    }

    setBusy(true);
    try {
      const [nextAlerts, nextComeback] = await Promise.all([
        alertsChanged ? saveRewardAlerts(shop.id, form.alerts) : saved.alerts,
        comebackChanged ? saveComeback(shop.id, form.comeback) : saved.comeback,
      ]);
      const next = { alerts: nextAlerts, comeback: nextComeback };
      setSaved(next);
      setForm(next);
      showSuccess("Automatic messages saved.");
    } catch (err) {
      showError(err);
    }
    setBusy(false);
  }

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-4 shadow-2xs sm:p-6">
      <h2 className="text-base font-bold tracking-tight text-stone-900">Automatic messages</h2>
      <p className="mt-1 text-xs text-stone-500">
        Set them once and the app sends them by itself. They are not counted in your offer limit.
      </p>

      <div className="mt-4 overflow-hidden rounded-2xl border border-stone-200/90">
        {/* Reward reminders */}
        <button
          type="button"
          aria-expanded={isRewardsOpen}
          onClick={() => setIsRewardsOpen(!isRewardsOpen)}
          className="group flex w-full cursor-pointer items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
          data-open={isRewardsOpen || undefined}
        >
          <RowIcon isActive>
            <rect x="3.5" y="8" width="13" height="8" rx="1.75" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 8h15M10 8v8M10 8C8.5 8 7 6.8 7 5.5S8 3.5 9.2 4.3L10 5l.8-.7C12 3.5 13 4.2 13 5.5S11.5 8 10 8Z" />
          </RowIcon>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-stone-900 sm:text-sm">Reward reminders</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-stone-500">
              On: {rewardSummary}. Tap to change.
            </span>
          </span>
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="mt-2 h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 group-data-open:rotate-180"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m5.5 8 4.5 4.5L14.5 8" />
          </svg>
        </button>

        <Reveal isOpen={isRewardsOpen}>
          <div className="space-y-2 bg-stone-50 px-3.5 pt-1 pb-4">
            <p className="text-[11px] leading-relaxed text-stone-500">
              Sent right after a visit. Write <strong className="font-semibold text-stone-800">{"{reward}"}</strong>{" "}
              where the reward name should go, like &quot;{shop.rewardText}&quot;.
            </p>
            {REWARD_ROWS.map(({ key, title, canTurnOff }) => {
              const alert = alerts[key];
              return (
                <div key={key} className="rounded-xl border border-stone-200/90 bg-white">
                  {canTurnOff ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={alert.on}
                      onClick={() => setAlert(key, { on: !alert.on })}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                    >
                      <span className="text-xs font-semibold text-stone-900">{title}</span>
                      <Switch isOn={alert.on} />
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <span className="text-xs font-semibold text-stone-900">{title}</span>
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                        Always on
                      </span>
                    </div>
                  )}
                  <Reveal isOpen={alert.on}>
                    <div className="space-y-3 border-t border-stone-100 px-3 pt-2.5 pb-3">
                      <MessageFields
                        name={key}
                        value={alert}
                        bodyMax={150}
                        problems={problems}
                        onChange={(values, field) => {
                          setAlert(key, values);
                          clearProblem(`${key}.${field}`);
                        }}
                      />
                    </div>
                  </Reveal>
                </div>
              );
            })}
          </div>
        </Reveal>

        {/* We miss you */}
        <div className="border-t border-stone-200/80">
          <button
            type="button"
            role="switch"
            aria-checked={isOn}
            onClick={() => setComeback({ days: isOn ? null : lastDays })}
            className="flex w-full cursor-pointer items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
          >
            <RowIcon isActive={isOn}>
              <path strokeLinejoin="round" d="M10 16.5s-6-3.6-6-8A3.3 3.3 0 0 1 10 6.6a3.3 3.3 0 0 1 6 1.9c0 4.4-6 8-6 8Z" />
            </RowIcon>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-stone-900 sm:text-sm">We miss you</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-stone-500">
                {isOn
                  ? `Sent once to each customer who has not come for ${comeback.days} days.`
                  : "Bring back customers who stopped coming."}
              </span>
            </span>
            <span className="mt-1.5">
              <Switch isOn={isOn} />
            </span>
          </button>

          <Reveal isOpen={isOn}>
            <div className="space-y-4 bg-stone-50 px-3.5 pt-1 pb-4">
              <div>
                <span className="mb-2 block text-[11px] font-medium text-stone-500">
                  When they have not come for
                </span>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-stone-200/60 p-1">
                  {COMEBACK_DAYS.map((n) => {
                    const active = comeback.days === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setComeback({ days: n });
                          setLastDays(n);
                        }}
                        className={`min-h-8 cursor-pointer rounded-lg text-xs font-semibold tabular-nums transition-all ${
                          active ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500 hover:text-stone-800"
                        }`}
                      >
                        {n} days
                      </button>
                    );
                  })}
                </div>
                {away && comeback.days && (
                  <p className="mt-2 text-[11px] text-stone-500">
                    Right now <strong className="font-semibold text-stone-800">{customers(away[comeback.days])}</strong>{" "}
                    with notifications on {away[comeback.days] === 1 ? "is" : "are"} away that long.
                  </p>
                )}
              </div>

              <MessageFields
                name="comeback"
                value={comeback}
                bodyMax={200}
                problems={problems}
                onChange={(values, field) => {
                  setComeback(values);
                  clearProblem(`comeback.${field}`);
                }}
              />
              <p className="text-[11px] leading-relaxed text-stone-500">
                Goes out between 10 am and 8 pm. A customer gets it again only after a new visit and
                another long gap.
              </p>
            </div>
          </Reveal>
        </div>
      </div>

      <Reveal isOpen={alertsChanged || comebackChanged}>
        <div className="flex gap-2 pt-4">
          <Button
            variant="secondary"
            className="flex-1"
            disabled={busy}
            onClick={() => {
              setForm(saved);
              setProblems({});
            }}
          >
            Cancel
          </Button>
          <Button variant="dark" className="flex-1" busy={busy} onClick={save}>
            Save
          </Button>
        </div>
      </Reveal>
    </section>
  );
}

function RowIcon({ isActive, children }: { isActive: boolean; children: ReactNode }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
        isActive ? "bg-[#2d2521] text-white" : "bg-stone-100 text-stone-600"
      }`}
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className="h-4.5 w-4.5" aria-hidden="true">
        {children}
      </svg>
    </span>
  );
}

function Switch({ isOn }: { isOn: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative block h-6 w-10 shrink-0 rounded-full transition-colors ${isOn ? "bg-[#2d2521]" : "bg-stone-300"}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
          isOn ? "translate-x-4" : ""
        }`}
      />
    </span>
  );
}

interface MessageFieldsProps {
  name: string;
  value: { title: string; body: string };
  bodyMax: number;
  problems: Record<string, string>;
  onChange: (values: { title?: string; body?: string }, field: "title" | "body") => void;
}

function MessageFields({ name, value, bodyMax, problems, onChange }: MessageFieldsProps) {
  return (
    <>
      <Field label="Title" error={problems[`${name}.title`]}>
        {(a11y) => (
          <input
            {...a11y}
            type="text"
            value={value.title}
            onChange={(e) => onChange({ title: e.target.value }, "title")}
            maxLength={50}
            className={`${inputClass} bg-white`}
          />
        )}
      </Field>
      <Field label="Message" error={problems[`${name}.body`]}>
        {(a11y) => (
          <div className="relative">
            <textarea
              {...a11y}
              value={value.body}
              onChange={(e) => onChange({ body: e.target.value }, "body")}
              maxLength={bodyMax}
              rows={2}
              className={`${inputClass} bg-white py-3 pb-8`}
            />
            <span className="pointer-events-none absolute right-3 bottom-2.5 text-[11px] font-medium tabular-nums text-stone-400">
              {value.body.length}/{bodyMax}
            </span>
          </div>
        )}
      </Field>
    </>
  );
}
