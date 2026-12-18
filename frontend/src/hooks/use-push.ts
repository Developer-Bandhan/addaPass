"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { showError, showSuccess } from "@/lib/notify";
import {
  getPushState,
  getPushSupport,
  turnPushOff,
  turnPushOn,
  type PushState,
} from "@/lib/push";

export function usePush() {
  const [state, setState] = useState<PushState | "loading" | "needs_install" | "unsupported">(
    "loading",
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const support = getPushSupport();
      if (support === "needs_install") return support;
      if (support === "no") return "unsupported";
      // If the check fails, the customer can still turn notifications on by hand.
      return getPushState().catch(() => "off" as const);
    }
    load().then((next) => active && setState(next));
    return () => {
      active = false;
    };
  }, []);

  async function run(action: () => Promise<PushState>) {
    setBusy(true);
    try {
      const next = await action();
      setState(next);
      if (next === "on") showSuccess("Notifications are on.");
      if (next === "off") showSuccess("Notifications are off.");
    } catch (err) {
      showError(
        err instanceof ApiError
          ? err
          : "Notifications could not be turned on. Please try again.",
      );
    }
    setBusy(false);
  }

  return {
    state,
    busy,
    turnOn: () => run(turnPushOn),
    turnOff: () => run(turnPushOff),
  };
}
