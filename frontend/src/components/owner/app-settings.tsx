"use client";

import { AppLockSetting } from "./app-lock-setting";
import { InstallSetting } from "./install-setting";
import { PageHeader } from "./page-header";
import { VisitModeSetting } from "./visit-mode-setting";

/** How visits are counted, and the owner app on this phone, such as the fingerprint lock. */
export function AppSettings() {
  return (
    <div className="stagger space-y-5">
      <PageHeader title="Settings" />
      <VisitModeSetting />
      <AppLockSetting />
      <InstallSetting />
    </div>
  );
}
