"use client";

import Link from "next/link";
import { useState } from "react";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import {
  FEEDBACK_KINDS,
  markFeedbackDone,
  saveFeedbackOn,
  type AdminFeedback,
  type AdminFeedbackList,
} from "@/lib/feedback-api";
import { loadAdminBadges } from "@/lib/admin-badges";
import { formatDateTime } from "@/lib/time";
import { ContactLinks, Empty, Loading, PageTitle, Panel } from "./parts";

type Show = "new" | "done" | "all";

const KIND_LABEL = Object.fromEntries(FEEDBACK_KINDS.map((k) => [k.value, k.label]));
const KIND_CLASS = {
  bug: "bg-red-50 text-red-700",
  idea: "bg-sky-50 text-sky-800",
  other: "bg-stone-100 text-stone-600",
};

/** What owners and customers wrote: problems, ideas and anything else. */
export function FeedbackPage() {
  const [show, setShow] = useState<Show>("new");
  const { data, error, retry } = useAdminData<AdminFeedbackList>(`/feedback?show=${show}`);

  const tabs: { value: Show; label: string; count?: number }[] = [
    { value: "new", label: "New", count: data?.counts.new },
    { value: "done", label: "Done", count: data?.counts.done },
    { value: "all", label: "All" },
  ];

  return (
    <div className="stagger space-y-4 lg:space-y-5">
      <PageTitle title="Feedback">{data && <OnSwitch isOn={data.isOn} onChange={retry} />}</PageTitle>

      <div role="tablist" aria-label="Show" className="grid max-w-sm grid-cols-3 gap-1 rounded-xl bg-stone-200/60 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={show === tab.value}
            onClick={() => setShow(tab.value)}
            className={`min-h-9 cursor-pointer rounded-lg text-[13px] font-semibold transition-all ${
              show === tab.value ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500 hover:text-stone-800"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && <span className="ml-1 tabular-nums text-stone-400">{tab.count}</span>}
          </button>
        ))}
      </div>

      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-32", "h-32"]} />}
      {data && !error && data.items.length === 0 && (
        <Panel>
          <Empty>{show === "new" ? "No new feedback." : "Nothing here yet."}</Empty>
        </Panel>
      )}
      {data && !error && data.items.length > 0 && (
        <ul className="grid gap-3 lg:grid-cols-2">
          {data.items.map((item) => (
            <FeedbackItem key={item.id} item={item} onChange={retry} />
          ))}
        </ul>
      )}
    </div>
  );
}

function OnSwitch({ isOn, onChange }: { isOn: boolean; onChange: () => void }) {
  const { busy, save } = useSave();
  async function toggle() {
    const saved = await save(
      () => saveFeedbackOn(!isOn),
      isOn ? "The feedback button is hidden." : "The feedback button is shown again.",
    );
    if (saved) onChange();
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      disabled={busy}
      onClick={toggle}
      className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-left transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-stone-900 disabled:cursor-wait"
    >
      <span className="text-[13px] font-medium text-stone-700">Button {isOn ? "on" : "off"}</span>
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 rounded-full transition-colors ${isOn ? "bg-stone-900" : "bg-stone-300"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${isOn ? "translate-x-4" : ""}`}
        />
      </span>
    </button>
  );
}

function FeedbackItem({ item, onChange }: { item: AdminFeedback; onChange: () => void }) {
  const { busy, save } = useSave();

  async function toggleDone() {
    const saved = await save(
      () => markFeedbackDone(item.id, !item.isDone),
      item.isDone ? "Moved back to new." : "Marked as done.",
    );
    if (saved) {
      onChange();
      void loadAdminBadges();
    }
  }

  return (
    <li className={`rounded-2xl border border-stone-200 bg-white p-4 ${item.isDone ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${KIND_CLASS[item.kind]}`}>
          {KIND_LABEL[item.kind]}
        </span>
        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
          {item.fromRole === "owner" ? "Owner" : "Customer"}
        </span>
        <span className="ml-auto text-[11px] tabular-nums text-stone-400">{formatDateTime(item.createdAt)}</span>
      </div>

      <p className="mt-3 text-sm leading-relaxed break-words whitespace-pre-wrap text-stone-900">{item.message}</p>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-stone-100 pt-3">
        <div className="min-w-0 text-xs text-stone-600">
          <p className="font-semibold text-stone-900">
            {item.name ?? "Deleted account"}
            {item.phone && <span className="ml-1.5 font-normal tabular-nums text-stone-500">+91 {item.phone}</span>}
          </p>
          {item.shops.length > 0 && <p className="mt-0.5 truncate">{item.shops.join(", ")}</p>}
          {item.page && <p className="mt-0.5 font-mono text-[11px] text-stone-400">{item.page}</p>}
          {item.device && (
            <details className="mt-1">
              <summary className="cursor-pointer text-[11px] text-stone-400">Device</summary>
              <p className="mt-1 text-[11px] break-all text-stone-500">{item.device}</p>
            </details>
          )}
        </div>
        {item.phone && <ContactLinks phone={item.phone} />}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={toggleDone}
        className="mt-3 min-h-10 w-full cursor-pointer rounded-xl border border-stone-200 text-[13px] font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-stone-900 disabled:cursor-wait disabled:opacity-60"
      >
        {item.isDone ? "Move back to new" : "Mark as done"}
      </button>
    </li>
  );
}

/** On the overview, only on phones: their tabs have no room for Feedback. */
export function FeedbackLink() {
  const { data } = useAdminData<AdminFeedbackList>("/feedback?show=new");
  if (!data || (data.counts.new === 0 && !data.isOn)) return null;
  return (
    <Link
      href="/admin/feedback"
      className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm transition-colors hover:bg-stone-50 md:hidden"
    >
      <span className="font-semibold text-stone-900">Feedback</span>
      <span className="text-[13px] tabular-nums text-stone-500">
        {data.counts.new === 0 ? "No new messages" : `${data.counts.new} new`} →
      </span>
    </Link>
  );
}
