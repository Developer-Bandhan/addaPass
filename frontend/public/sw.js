// Service worker: shows push notifications and opens the offer when one is tapped.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // Browsers require a visible notification for every push, so show a plain one.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || "AddaPass", {
      body: message.body || "You have a new message.",
      icon: message.icon || "/icons/icon-192.png",
      badge: "/icons/badge.png",
      image: message.image || undefined,
      tag: message.tag,
      data: { url: message.url || "/c" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openPage(new URL(event.notification.data.url, self.location.origin).href));
});

/** Reuses an open customer page. Never takes over an owner or counter page. */
async function openPage(url) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const page = windows.find((w) => /^\/c(\/|$)/.test(new URL(w.url).pathname));
  if (page) {
    try {
      await page.focus();
      if (await page.navigate(url)) return;
    } catch {
      // Not allowed for this page: open a new one instead.
    }
  }
  await self.clients.openWindow(url);
}
