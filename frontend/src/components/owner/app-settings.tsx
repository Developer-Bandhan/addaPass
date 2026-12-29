"use client";

import { AppLockSetting } from "./app-lock-setting";
import { BranchesSetting } from "./branches-setting";
import { InstallSetting } from "./install-setting";
import { MinBillSetting } from "./min-bill-setting";
import { PageHeader } from "./page-header";
import { RedeemModeSwitch } from "./redeem-mode-switch";

/** Settings from the menu: branches, how free items are given, the smallest bill, and the owner app on this phone. */
export function AppSettings() {
  return (
    <div className="stagger space-y-5">
      <PageHeader title="Settings" />
      <BranchesSetting />
      <RedeemModeSwitch />
      <MinBillSetting />
      <AppLockSetting />
      <InstallSetting />
    </div>
  );
}
