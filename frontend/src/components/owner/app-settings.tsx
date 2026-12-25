"use client";

import { AppLockSetting } from "./app-lock-setting";
import { InstallSetting } from "./install-setting";
import { PageHeader } from "./page-header";

/** Settings for the owner app on this phone, such as the fingerprint lock. Opened from the menu. */
export function AppSettings() {
  return (
    <div className="stagger space-y-5">
      <PageHeader title="Settings" />
      <AppLockSetting />
      <InstallSetting />
    </div>
  );
}
