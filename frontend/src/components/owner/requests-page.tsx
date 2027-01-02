"use client";

import { useState } from "react";
import { RequestsList } from "@/components/requests/requests-list";
import { LoadFailed } from "@/components/ui/load-failed";
import { listedTickets, useShopRequests } from "@/hooks/use-shop-requests";
import { ALL_BRANCHES, answerVisit, giveFromList, usesMode } from "@/lib/owner-api";
import { BranchChip } from "./branch-chip";
import { useOwner } from "./owner-context";
import { PageHeader } from "./page-header";

const CHECK_MS = 4000;

/** Visits that wait for the shop, and free items it still has to give, of all branches or of one. */
export function RequestsPage() {
  const [branchId, setBranchId] = useState(ALL_BRANCHES);
  return (
    <div className="space-y-5">
      <PageHeader title="Requests" />
      <BranchChip value={branchId} onChange={setBranchId} />
      {/* A new list for each branch: the entries of the last one are gone at once, and make no sound. */}
      <BranchRequests key={branchId} branchId={branchId} />
    </div>
  );
}

function BranchRequests({ branchId }: { branchId: string }) {
  const { shop } = useOwner();
  const { data, error, reload } = useShopRequests(shop.id, CHECK_MS, branchId);
  const withBranch = <T extends { branchName: string }>(entries: T[]) =>
    shop.branches.length > 1 ? entries : entries.map((entry) => ({ ...entry, branchName: undefined }));

  return (
    <>
      {error && <LoadFailed message={error} onRetry={reload} />}
      {!data && !error && <p className="text-stone-600">Loading…</p>}
      {data && (
        <RequestsList
          visits={withBranch(data.visits)}
          tickets={withBranch(listedTickets(data.tickets, usesMode(shop, "approve")))}
          onAnswer={(id, what) => answerVisit(shop.id, id, what)}
          onGive={(id) => giveFromList(shop.id, id)}
          reload={reload}
        />
      )}
    </>
  );
}
