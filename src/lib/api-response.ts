import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export interface ApiErrorPayload {
  error: {
    message: string;
    code: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export function jsonOk<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, { status });
}

export function jsonError(
  message: string,
  status = 400,
  code = "BAD_REQUEST",
  fieldErrors?: Record<string, string[]>
): NextResponse<ApiErrorPayload> {
  return NextResponse.json(
    {
      error: {
        message,
        code,
        ...(fieldErrors ? { fieldErrors } : {}),
      },
    },
    { status }
  );
}

export function jsonZodError(err: ZodError): NextResponse<ApiErrorPayload> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_form";
    if (!fieldErrors[key]) fieldErrors[key] = [];
    fieldErrors[key].push(issue.message);
  }
  return jsonError("Validation failed. Check the highlighted fields.", 400, "VALIDATION_ERROR", fieldErrors);
}
