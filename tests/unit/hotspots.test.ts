import { describe, expect, it } from "vitest";
import {
  computeComplaintRecencyWeight,
  computeSeverityScore,
} from "@/lib/hotspots";

describe("hotspot severity & recency", () => {
  it("computes severity score as unresolved 14d complaints plus disrupted 14d trips", () => {
    expect(computeSeverityScore(4, 2)).toBe(6);
    expect(computeSeverityScore(0, 0)).toBe(0);
  });

  it("weights recent complaints higher than 14-day-old complaints", () => {
    const now = new Date("2026-12-10T00:00:00Z");
    const today = new Date("2026-12-10T00:00:00Z");
    const tenDaysAgo = new Date("2026-11-30T00:00:00Z");
    expect(computeComplaintRecencyWeight(today, now)).toBe(1);
    expect(computeComplaintRecencyWeight(tenDaysAgo, now)).toBeLessThan(0.4);
  });
});
