"use client";

import { AppLockSetting } from "./app-lock-setting";
import { BranchesSetting } from "./branches-setting";
import { InstallSetting } from "./install-setting";
import { MinBillSetting } from "./min-bill-setting";
import { PageHeader } from "./page-header";
import { useOwner } from "./owner-context";
import { RedeemModeSwitch } from "./redeem-mode-switch";
import { VisitModeSetting } from "./visit-mode-setting";

/** Settings from the menu: how visits are counted, branches, free items, the smallest bill, and the owner app on this phone. */
export function AppSettings() {
  const { shop } = useOwner();
  return (
    <div className="stagger space-y-5">
      <PageHeader title="Settings" />
      <VisitModeSetting />
      <BranchesSetting />
      {/* A shop with the printed QR accepts visits and gives free items from its Requests list. */}
      {shop.visitMode === "counter" && (
        <>
          <RedeemModeSwitch />
          <MinBillSetting />
        </>
      )}
      <AppLockSetting />
      <InstallSetting />
    </div>
  );
}
