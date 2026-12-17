import { describe, expect, it } from "vitest";
import { normalizeIndianPhone } from "@/lib/phone";

describe("normalizeIndianPhone", () => {
  it("normalizes 10-digit, +91, 91, and 0-prefixed Indian mobile numbers", () => {
    expect(normalizeIndianPhone("9845012345")).toBe("+919845012345");
    expect(normalizeIndianPhone("+91 98450-12345")).toBe("+919845012345");
    expect(normalizeIndianPhone("098450 12345")).toBe("+919845012345");
    expect(normalizeIndianPhone("919845012345")).toBe("+919845012345");
  });

  it("rejects numbers not starting with 6-9 or wrong length", () => {
    expect(normalizeIndianPhone("5845012345")).toBeNull();
    expect(normalizeIndianPhone("12345")).toBeNull();
    expect(normalizeIndianPhone("+911234567890")).toBeNull();
  });
});
