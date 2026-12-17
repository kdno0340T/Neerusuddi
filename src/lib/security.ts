import type { NextRequest } from "next/server";

/**
 * Verify that state-changing requests originate from the same host
 * to protect custom API mutations against cross-site request forgery.
 */
export function verifyCsrfOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  // Same-origin non-browser clients (e.g. curl/Playwright API calls) may omit Origin
  if (!origin && !referer) {
    return true;
  }

  if (!host) {
    return false;
  }

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }

  if (referer) {
    try {
      const refererHost = new URL(referer).host;
      return refererHost === host;
    } catch {
      return false;
    }
  }

  return false;
}
