"use client";

import { RequestsList } from "@/components/requests/requests-list";
import { LoadFailed } from "@/components/ui/load-failed";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { answerStaffVisit, giveStaffItem } from "@/lib/staff-api";
import { CounterHeader } from "./counter-header";
import type { CounterData } from "./use-counter-qr";
import { useStaffRequests } from "./use-staff-requests";

interface Props {
  data: CounterData;
  /** The owner stopped this phone: the screen says it at once. */
  onOff: () => void;
}

/** A staff phone in a branch with the printed QR. It shows only the visits and free items of that branch. */
export function StaffRequests({ data: { shop, branchName }, onOff }: Props) {
  const { data, error, reload } = useStaffRequests(onOff);
  useWakeLock();

  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-5 px-4 py-4">
      <CounterHeader shop={shop} branchName={data?.branchName ?? branchName} badge="Staff" />
      {error && <LoadFailed message={error} onRetry={reload} />}
      {!data && !error && <p className="text-stone-600">Loading…</p>}
      {data && (
        <RequestsList
          visits={data.visits}
          tickets={data.tickets}
          onAnswer={answerStaffVisit}
          onGive={giveStaffItem}
          reload={reload}
        />
      )}
    </main>
  );
}
