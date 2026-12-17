import { z } from "zod";

/**
 * Normalize an Indian mobile phone number to canonical `+91XXXXXXXXXX` format.
 * Accepts 10-digit numbers, `+91`, `91`, and `0` prefixes, stripping spaces and dashes.
 * Returns null if the number is not a valid Indian mobile number (10 digits starting with 6-9).
 */
export function normalizeIndianPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, "");

  let tenDigits = cleaned;
  if (tenDigits.startsWith("+91")) {
    tenDigits = tenDigits.slice(3);
  } else if (tenDigits.startsWith("91") && tenDigits.length === 12) {
    tenDigits = tenDigits.slice(2);
  } else if (tenDigits.startsWith("0") && tenDigits.length === 11) {
    tenDigits = tenDigits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(tenDigits)) {
    return null;
  }

  return `+91${tenDigits}`;
}

/** Zod schema that validates and normalizes an Indian mobile number. */
export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const normalized = normalizeIndianPhone(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid 10-digit Indian mobile number starting with 6 to 9.",
      });
      return z.NEVER;
    }
    return normalized;
  });
