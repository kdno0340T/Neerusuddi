import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { tankerSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

const patchTankerSchema = tankerSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const { id } = await context.params;
  const existing = await prisma.tanker.findUnique({ where: { id } });
  if (!existing || existing.areaId !== authRes.admin.areaId) {
    return jsonError("Tanker not found in your area.", 404, "NOT_FOUND");
  }

  const body = await request.json().catch(() => null);
  const parsed = patchTankerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const tanker = await prisma.tanker.update({
    where: { id },
    data: parsed.data,
  });

  return jsonOk({ tanker });
}
