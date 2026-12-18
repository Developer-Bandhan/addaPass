"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, errorMessage } from "@/lib/api";
import { scanQr, type JoinNeeded, type VisitResult } from "@/lib/customer-api";
import { JoinFlow } from "./join-flow";
import { Problem } from "./problem";
import { VisitResultView } from "./visit-result";

/** Opened by the counter QR. Counts the visit, or asks the visitor to join first. */
export function ScanPage() {
  const { shopId } = useParams<{ shopId: string }>();
  const token = useSearchParams().get("t") ?? "";
  const [result, setResult] = useState<VisitResult | JoinNeeded | null>(null);
  const [problem, setProblem] = useState<{ message: string; canRetry: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    scanQr(shopId, token).then(
      (r) => active && setResult(r),
      (err) => {
        if (!active) return;
        // Retrying helps only when the problem was the connection or the server.
        const canRetry = !(err instanceof ApiError) || err.status === 0 || err.status >= 500;
        setProblem({ message: errorMessage(err), canRetry });
      },
    );
    return () => {
      active = false;
    };
  }, [shopId, token, attempt]);

  if (problem) {
    const retry = () => {
      setProblem(null);
      setAttempt(attempt + 1);
    };
    return <Problem message={problem.message} onRetry={problem.canRetry ? retry : undefined} />;
  }
  if (!result) return <p className="text-zinc-600">Please wait…</p>;
  if (result.status === "join_needed") {
    return (
      <JoinFlow
        shop={result.shop}
        customerName={result.customerName}
        source="scan"
        onDone={setResult}
      />
    );
  }
  return <VisitResultView result={result} qrToken={token} />;
}
