/** What this device is, like "Android phone", so the owner can tell counter devices apart. */
export function deviceName(): string {
  const { userAgent, maxTouchPoints } = navigator;
  if (/iPhone/.test(userAgent)) return "iPhone";
  // iPads say that they are a Mac, but Macs have no touch screen.
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(userAgent)) return /Mobile/.test(userAgent) ? "Android phone" : "Android tablet";
  return "Computer";
}
