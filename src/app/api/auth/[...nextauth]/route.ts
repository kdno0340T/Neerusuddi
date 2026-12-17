import type { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonError } from "@/lib/api-response";

export const GET = handlers.GET;

export async function POST(request: NextRequest) {
  if (request.nextUrl.pathname.endsWith("/callback/credentials")) {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError(
        "Too many login attempts. Try again in 15 minutes.",
        429,
        "RATE_LIMITED"
      );
    }
  }
  return handlers.POST(request);
}
