"use client";

// Loads the install helper on every owner page, so the browser's one-time install offer
// is caught even when the owner opens the dashboard later.
import "@/lib/install";

export function InstallListener() {
  return null;
}
