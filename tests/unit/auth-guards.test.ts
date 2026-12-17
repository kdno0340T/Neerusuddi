import { describe, expect, it } from "vitest";
import { AdminRole } from "@prisma/client";
import { canAccessArea } from "@/lib/area-access";
import { checkRateLimit, resetRateLimits } from "@/lib/rate-limit";

describe("canAccessArea", () => {
  it("restricts area admins to their own session areaId", () => {
    const adminA = { role: AdminRole.AREA_ADMIN, areaId: "area-kadri" };
    expect(canAccessArea(adminA, "area-kadri")).toBe(true);
    expect(canAccessArea(adminA, "area-kankanady")).toBe(false);
  });

  it("allows super admins across all areas", () => {
    const superAdmin = { role: AdminRole.SUPER_ADMIN, areaId: null };
    expect(canAccessArea(superAdmin, "area-kadri")).toBe(true);
    expect(canAccessArea(superAdmin, "area-kankanady")).toBe(true);
  });
});

describe("checkRateLimit", () => {
  it("blocks requests beyond maxRequests within the window", () => {
    resetRateLimits();
    expect(checkRateLimit("login:1.2.3.4", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("login:1.2.3.4", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("login:1.2.3.4", 2, 60_000).allowed).toBe(false);
  });
});
