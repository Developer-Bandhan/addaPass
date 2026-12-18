import { NextResponse, type NextRequest } from "next/server";

export const config = { matcher: ["/admin", "/admin/:path*"] };

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

/**
 * /admin exists only on devices that opened the admin's secret link. Everyone else gets the normal
 * "page not found". This only hides the pages: the backend checks the login for all data.
 */
export async function proxy(request: NextRequest) {
  const res = await fetch(`${BACKEND_URL}/api/admin/gate`, {
    headers: { cookie: request.headers.get("cookie") ?? "" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (res?.status === 204) return NextResponse.next();
  // No page has this address, so Next.js answers with its own 404 page.
  return NextResponse.rewrite(new URL("/page-not-found", request.url));
}
