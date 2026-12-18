"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

type Status = "checking" | "ok" | "down";

const LABEL: Record<Status, string> = {
  checking: "Checking…",
  ok: "Working",
  down: "Not working",
};

const COLOR: Record<Status, string> = {
  checking: "bg-zinc-300",
  ok: "bg-green-500",
  down: "bg-red-500",
};

export function SystemStatus() {
  const [backend, setBackend] = useState<Status>("checking");
  const [database, setDatabase] = useState<Status>("checking");

  useEffect(() => {
    let active = true;
    api("/health")
      .then(() => ["ok", "ok"] as const)
      // 503 means the backend answered but could not reach the database.
      .catch((err) =>
        err instanceof ApiError && err.status === 503
          ? (["ok", "down"] as const)
          : (["down", "down"] as const),
      )
      .then(([b, d]) => {
        if (!active) return;
        setBackend(b);
        setDatabase(d);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ul className="w-full divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
      <Row name="Backend" status={backend} />
      <Row name="Database" status={database} />
    </ul>
  );
}

function Row({ name, status }: { name: string; status: Status }) {
  return (
    <li className="flex items-center justify-between px-5 py-4">
      <span className="font-medium">{name}</span>
      <span className="flex items-center gap-2 text-sm text-zinc-600">
        <span className={`h-2.5 w-2.5 rounded-full ${COLOR[status]}`} aria-hidden />
        {LABEL[status]}
      </span>
    </li>
  );
}
