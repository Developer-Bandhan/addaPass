"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import { saveOfferLimits, type OfferLimits } from "@/lib/admin-api";
import { toNumber, toText } from "./form-parts";
import { Loading, PageTitle, Panel } from "./parts";

/** How many offers every shop can send. One shop can get its own limits on its page. */
export function OfferLimitsPage() {
  const { data, error, retry } = useAdminData<{ settings: OfferLimits }>("/offers/settings");

  return (
    <div className="stagger space-y-4 lg:space-y-5">
      <PageTitle title="Offer limits" backHref="/admin/shops" />
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-56"]} />}
      {data && !error && <LimitsForm settings={data.settings} />}
    </div>
  );
}

function LimitsForm({ settings }: { settings: OfferLimits }) {
  const [perMonth, setPerMonth] = useState(toText(settings.perMonth));
  const [perDay, setPerDay] = useState(toText(settings.perDay));
  const [unlimited, setUnlimited] = useState(settings.unlimited);
  const { busy, save } = useSave();
  const switcher = useSave();

  const body = (noLimit: boolean) => ({
    perMonth: toNumber(perMonth),
    perDay: toNumber(perDay),
    unlimited: noLimit,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    void save(() => saveOfferLimits("/settings", body(unlimited)), "Offer limits saved.");
  }

  /** One tap, saved at once. */
  async function toggle() {
    const next = !unlimited;
    const saved = await switcher.save(
      () => saveOfferLimits("/settings", body(next)),
      next ? "No limit: every shop can send offers any time." : "Limits are on again.",
    );
    if (saved) setUnlimited(next);
  }

  return (
    <Panel title="For all shops">
      <div className="space-y-4 px-4 pt-1 pb-5 sm:px-5">
        <p className="text-[13px] leading-relaxed text-stone-500">
          Offers that owners send themselves. Free item alerts are not counted. A shop can get its
          own limits, extra offers for a special day, no limit, or be stopped, on its page.
        </p>

        <button
          type="button"
          role="switch"
          aria-checked={unlimited}
          disabled={switcher.busy}
          onClick={toggle}
          className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-3 text-left transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-900 disabled:cursor-wait"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-stone-900">No limit</span>
            <span className="block text-xs text-stone-500">
              {unlimited ? "On: every shop can send offers any time." : "Off: the limits below are used."}
            </span>
          </span>
          <span
            aria-hidden="true"
            className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${unlimited ? "bg-stone-900" : "bg-stone-300"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${unlimited ? "translate-x-4" : ""}`}
            />
          </span>
        </button>

        <form
          onSubmit={submit}
          noValidate
          className={`space-y-4 transition-opacity ${unlimited ? "opacity-50" : ""}`}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Offers in 30 days"
              hint="0 to 100"
              inputMode="numeric"
              value={perMonth}
              onChange={setPerMonth}
            />
            <TextField
              label="Offers a day"
              hint="0 to 10. A day starts at midnight in India."
              inputMode="numeric"
              value={perDay}
              onChange={setPerDay}
            />
          </div>
          <Button type="submit" variant="dark" busy={busy}>
            Save limits
          </Button>
        </form>
      </div>
    </Panel>
  );
}
