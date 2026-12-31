"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import {
  saveAppSettings,
  type AppSettings,
  type ServerInfo,
  type SettingRanges,
  type SmsNumbers,
} from "@/lib/admin-api";
import { toNumber, toText } from "./form-parts";
import { PosterDesigns } from "./poster-designs";
import { Empty, Loading, PageTitle, Panel, StatGrid } from "./parts";

/** SMS numbers, the rules the admin can change, and room on the server. */
export function SettingsPage() {
  const { data, error, retry } = useAdminData<{ settings: AppSettings; ranges: SettingRanges }>("/settings");

  return (
    <div className="stagger space-y-4 lg:space-y-5">
      <PageTitle title="Settings" />
      <SmsPanel />
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-96"]} />}
      {data && !error && <RulesForm settings={data.settings} ranges={data.ranges} />}
      <PosterDesigns />
      <ServerPanel />
    </div>
  );
}

// --- SMS ---

const SHOW_FIRST = 8;

function SmsPanel() {
  const [kind, setKind] = useState<"sms" | "test">("sms");
  const [showAll, setShowAll] = useState(false);
  const { data, error, retry } = useAdminData<SmsNumbers>(`/otp/sms${kind === "test" ? "?kind=test" : ""}`);
  const word = kind === "sms" ? "SMS" : "Test codes";

  const rows = data ? (showAll ? data.rows : data.rows.slice(0, SHOW_FIRST)) : [];

  return (
    <Panel
      title="Login codes sent"
      action={
        <div role="radiogroup" aria-label="Which codes" className="flex rounded-lg bg-stone-100 p-0.5 text-xs font-semibold">
          {(["sms", "test"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={kind === value}
              onClick={() => setKind(value)}
              className={`min-h-8 cursor-pointer rounded-md px-2.5 transition-colors ${
                kind === value ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-800"
              }`}
            >
              {value === "sms" ? "Real SMS" : "Test code"}
            </button>
          ))}
        </div>
      }
    >
      <div className="space-y-4 px-4 pt-1 pb-4 sm:px-5">
        {error && <LoadFailed message={error} onRetry={retry} />}
        {!data && !error && <Loading heights={["h-20", "h-32"]} />}
        {data && (
          <>
            <StatGrid
              isPair
              stats={[
                {
                  label: `${word} today`,
                  value: data.today,
                  note: kind === "sms" ? `Limit ${data.limitPerDay.toLocaleString("en-IN")} a day` : "No SMS, no cost",
                },
                { label: `${word} in 30 days`, value: data.month },
              ]}
            />
            <p className="text-xs text-stone-500">
              Today starts at midnight in India. An owner&apos;s login counts for the owner&apos;s shop, a
              customer&apos;s for the shop they join.
            </p>

            {data.rows.length === 0 ? (
              <Empty>No {kind === "sms" ? "SMS" : "test codes"} in 30 days.</Empty>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full min-w-[26rem] text-left text-[13px]">
                  <thead className="bg-stone-50 text-xs text-stone-500">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">Shop</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Today</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">30 days</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {rows.map((row) => (
                      <tr key={row.shopId ?? row.without}>
                        <td className="px-3 py-2.5">
                          {row.shopId ? (
                            <Link href={`/admin/shops/${row.shopId}`} className="font-semibold text-stone-900 hover:underline">
                              {row.shopName}
                            </Link>
                          ) : (
                            <span className="font-semibold text-stone-600">
                              {row.without === "owner" ? "New owners signing up" : "Customer logins on My cards"}
                            </span>
                          )}
                        </td>
                        <Counts owner={row.todayOwner} customer={row.todayCustomer} />
                        <Counts owner={row.monthOwner} customer={row.monthCustomer} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {data.rows.length > SHOW_FIRST && (
              <button
                type="button"
                onClick={() => setShowAll(!showAll)}
                className="min-h-9 cursor-pointer text-[13px] font-semibold text-stone-700 hover:text-stone-900"
              >
                {showAll ? "Show less" : `Show all ${data.rows.length}`}
              </button>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}

/** The total, and below it who asked: the owner or customers. */
function Counts({ owner, customer }: { owner: number; customer: number }) {
  const parts = [owner > 0 && `${owner} owner`, customer > 0 && `${customer} customer`].filter(Boolean);
  return (
    <td className="px-3 py-2.5 text-right align-top tabular-nums">
      <span className="block font-semibold text-stone-900">{owner + customer}</span>
      {parts.length > 0 && <span className="block text-[11px] text-stone-500">{parts.join(" · ")}</span>}
    </td>
  );
}

// --- rules ---

interface FieldInfo {
  key: keyof AppSettings;
  label: string;
  unit: string;
  hint: string;
}

const GROUPS: { title: string; note: string; fields: FieldInfo[] }[] = [
  {
    title: "Login codes",
    note: "Real SMS cost money. These limits stop someone from guessing a code or sending many SMS.",
    fields: [
      { key: "otpWrongTries", label: "Wrong codes allowed", unit: "tries", hint: "For one code. Then a new one is needed, and the number waits 15 minutes." },
      { key: "smsPerPhoneDay", label: "SMS a day to one number", unit: "SMS", hint: "Then that number waits until the next day." },
      { key: "smsPerDay", label: "SMS a day for the whole app", unit: "SMS", hint: "Then nobody gets a code until the next day. Keeps the SMS wallet safe." },
    ],
  },
  {
    title: "Staying logged in",
    note: "Each use starts the count again. A shorter time also logs out phones not used for that long.",
    fields: [
      { key: "ownerLoginDays", label: "Owners", unit: "days", hint: "An owner's phone not used this long is logged out." },
      { key: "customerLoginDays", label: "Customers", unit: "days", hint: "A customer's phone not used this long is logged out." },
      { key: "ownerLockMinutes", label: "Owner app lock", unit: "minutes", hint: "With the fingerprint / Face ID lock on: the app locks after this long open without use. Leaving the app always locks it." },
    ],
  },
  {
    title: "Offers",
    note: "Offers stay on each shop's card in the customer app, also when the phone notification was removed.",
    fields: [{ key: "offerInboxDays", label: "Offers stay on the cards", unit: "days", hint: "Older offers are not shown." }],
  },
];

function RulesForm({ settings, ranges }: { settings: AppSettings; ranges: SettingRanges }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, toText(value)])) as Record<keyof AppSettings, string>,
  );
  const [saved, setSaved] = useState(settings);
  const { busy, save } = useSave();

  const isChanged = (Object.keys(saved) as (keyof AppSettings)[]).some((key) => toNumber(values[key]) !== saved[key]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const body = Object.fromEntries(
      Object.entries(values).map(([key, text]) => [key, toNumber(text)]),
    ) as unknown as AppSettings;
    void save(async () => {
      const result = await saveAppSettings(body);
      setSaved(result.settings);
    }, "Settings saved. They work at once.");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 lg:space-y-5">
      {GROUPS.map((group) => (
        <Panel key={group.title} title={group.title}>
          <div className="space-y-4 px-4 pt-1 pb-5 sm:px-5">
            <p className="text-[13px] leading-relaxed text-stone-500">{group.note}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {group.fields.map(({ key, label, unit, hint }) => {
                const [min, max] = ranges[key];
                return (
                  <TextField
                    key={key}
                    label={label}
                    hint={`${min} to ${max.toLocaleString("en-IN")} ${unit}. ${hint}`}
                    inputMode="numeric"
                    value={values[key]}
                    onChange={(text) => setValues({ ...values, [key]: text })}
                  />
                );
              })}
            </div>
          </div>
        </Panel>
      ))}
      <p className="text-[13px] text-stone-500">
        Free trial days are on the{" "}
        <Link href="/admin/payments" className="font-semibold text-stone-800 underline underline-offset-2">
          Payments
        </Link>{" "}
        page. Offer limits are on the{" "}
        <Link href="/admin/offer-limits" className="font-semibold text-stone-800 underline underline-offset-2">
          Offer limits
        </Link>{" "}
        page.
      </p>
      <Button type="submit" variant="dark" busy={busy} disabled={!isChanged}>
        Save settings
      </Button>
    </form>
  );
}

// --- server ---

const GB = 1024 ** 3;
const MB = 1024 ** 2;
const size = (bytes: number) =>
  bytes >= GB ? `${(bytes / GB).toFixed(1)} GB` : `${Math.max(0.1, bytes / MB).toFixed(1)} MB`;

function ServerPanel() {
  const { data, error, retry } = useAdminData<ServerInfo>("/server");
  const used = data?.disk ? data.disk.totalBytes - data.disk.freeBytes : 0;
  const percent = data?.disk ? Math.round((used / data.disk.totalBytes) * 100) : 0;
  const barColour = percent >= 90 ? "bg-red-600" : percent >= 80 ? "bg-amber-500" : "bg-stone-800";

  return (
    <Panel title="Server">
      <div className="space-y-4 px-4 pt-1 pb-5 sm:px-5">
        {error && <LoadFailed message={error} onRetry={retry} />}
        {!data && !error && <Loading heights={["h-24"]} />}
        {data && (
          <>
            {data.disk ? (
              <div>
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="font-semibold text-stone-900">Disk {percent}% full</span>
                  <span className="tabular-nums text-stone-500">
                    {size(data.disk.freeBytes)} free of {size(data.disk.totalBytes)}
                  </span>
                </div>
                <div
                  role="meter"
                  aria-label="Disk used"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100"
                >
                  <div className={`h-full rounded-full ${barColour}`} style={{ width: `${percent}%` }} />
                </div>
                {percent >= 80 && (
                  <p className="mt-2 text-[13px] font-medium text-amber-700">
                    The disk is getting full. When it is full, pictures cannot be uploaded and the app can stop.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[13px] text-stone-500">This server cannot tell how full its disk is.</p>
            )}
            <StatGrid
              isPair
              stats={[
                { label: "Pictures", value: size(data.uploads.bytes), note: `${data.uploads.files.toLocaleString("en-IN")} files` },
                { label: "Database", value: size(data.databaseBytes), note: "Shops, customers, visits" },
              ]}
            />
          </>
        )}
      </div>
    </Panel>
  );
}
