"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadFailed } from "@/components/ui/load-failed";
import { SelectPill } from "@/components/ui/select-pill";
import { useAdminData } from "@/hooks/use-admin-data";
import { PAGE_LABELS, TRAFFIC_SOURCES, type TrafficSource } from "@/lib/analytics";
import { Empty, Loading, PageTitle, Panel, StatGrid } from "./parts";

const PERIODS = { today: "Today", "last-7": "Last 7 days", "last-30": "Last 30 days", all: "All time" };
const { untagged, ...SHARE_SOURCES } = TRAFFIC_SOURCES;
const SOURCE_FILTERS = { all: "All sources", untagged, ...SHARE_SOURCES };
const number = new Intl.NumberFormat("en-IN");

interface TrafficTotals {
  views: number;
  visitors: number;
}

interface TrafficRow extends TrafficTotals {
  name: string;
}

interface AnalyticsReport {
  total: TrafficTotals;
  pages: TrafficRow[];
  sources: TrafficRow[];
}

function ReportTable({ rows, type }: { rows: TrafficRow[]; type: "page" | "source" }) {
  const isPage = type === "page";
  return (
    <Panel title={isPage ? "Pages visited" : "Traffic sources"}>
      {rows.length === 0 ? (
        <Empty>No traffic recorded for this selection.</Empty>
      ) : (
        <table className="w-full table-fixed text-left text-sm" aria-label={isPage ? "Pages visited" : "Traffic sources"}>
          <thead className="text-xs text-stone-500">
            <tr>
              <th scope="col" className="w-1/2 px-4 py-2 font-medium sm:px-5">{isPage ? "Page" : "Source"}</th>
              <th scope="col" className="px-2 py-2 text-right font-medium">Views</th>
              <th scope="col" className="px-4 py-2 text-right font-medium sm:px-5">Unique visitors</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 border-t border-stone-100">
            {rows.map(({ name, views, visitors }) => (
              <tr key={name}>
                <th scope="row" className="px-4 py-2.5 font-medium text-stone-900 sm:px-5">
                  {isPage ? (PAGE_LABELS[name] ?? name) : (TRAFFIC_SOURCES[name as TrafficSource] ?? name)}
                  {isPage && <span className="block text-xs font-normal wrap-break-word text-stone-500">{name}</span>}
                </th>
                <td className="px-2 py-2.5 text-right tabular-nums">{number.format(views)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums sm:px-5">{number.format(visitors)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function ShareLink() {
  const [source, setSource] = useState<keyof typeof SHARE_SOURCES>("share");
  const [result, setResult] = useState<{ url: string; copied: boolean }>();

  async function copyLink() {
    const url = new URL("/", window.location.origin);
    url.searchParams.set("ref", source);
    const link = url.toString();
    const copied = await navigator.clipboard?.writeText(link).then(() => true, () => false);
    setResult({ url: link, copied: copied ?? false });
  }

  return (
    <Panel title="Share a tracked homepage link" className="pb-4">
      <div className="space-y-3 px-4 pt-1 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-36">
            <SelectPill icon="arrow" label="Link source" options={SHARE_SOURCES} value={source}
              isChanged={source !== "share"} onChange={(next) => { setSource(next); setResult(undefined); }} />
          </div>
          <Button variant="secondary" onClick={() => void copyLink()}>Copy link</Button>
        </div>
        {result && (
          <label className="block text-xs font-medium text-stone-600">
            <span role="status">{result.copied ? "Link copied" : "Select and copy this link"}</span>
            <input
              className="mt-1 block w-full rounded-lg border border-stone-200 px-2 py-2 text-sm text-stone-900"
              readOnly value={result.url} onFocus={(event) => event.currentTarget.select()}
            />
          </label>
        )}
      </div>
    </Panel>
  );
}

export function TrafficReport() {
  const [period, setPeriod] = useState<keyof typeof PERIODS>("last-7");
  const [source, setSource] = useState<keyof typeof SOURCE_FILTERS>("all");
  const query = new URLSearchParams({ period: period.replace("last-", "") });
  if (source !== "all") query.set("source", source);
  const { data, error, isLoading, retry } = useAdminData<AnalyticsReport>(`/analytics?${query}`);

  return (
    <div className="stagger space-y-4">
      <PageTitle title="Traffic" />
      <p className="text-sm text-stone-600">Unique visitors are estimated by browser. Dates use India time.</p>
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-32">
          <SelectPill icon="clock" label="Date range" options={PERIODS} value={period}
            isChanged={period !== "last-7"} onChange={setPeriod} />
        </div>
        <div className="min-w-32">
          <SelectPill icon="chart" label="Traffic source" options={SOURCE_FILTERS} value={source}
            isChanged={source !== "all"} onChange={setSource} />
        </div>
        <Button variant="secondary" onClick={retry} disabled={isLoading}>Refresh</Button>
      </div>
      {error && <LoadFailed message={error} onRetry={retry} />}
      {isLoading && <Loading heights={["h-18", "h-52"]} />}
      {data && !isLoading && !error && (
        <>
          <StatGrid isPair stats={[
            { label: "Total views", value: data.total.views },
            { label: "Unique visitors", value: data.total.visitors },
          ]} />
          <ReportTable rows={data.pages} type="page" />
          {source === "all" && <ReportTable rows={data.sources} type="source" />}
        </>
      )}
      <ShareLink />
    </div>
  );
}
