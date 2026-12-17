import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireSuperAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

const patchAdminSchema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireSuperAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const { id } = await context.params;
  if (id === authRes.admin.id) {
    return jsonError(
      "You cannot deactivate your own Super Admin account.",
      400,
      "CANNOT_DEACTIVATE_SELF"
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = patchAdminSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const target = await prisma.admin.findUnique({ where: { id } });
  if (!target) {
    return jsonError("Admin account not found.", 404, "NOT_FOUND");
  }

  const updated = await prisma.admin.update({
    where: { id },
    data: { isActive: parsed.data.isActive },
    select: { id: true, adminCode: true, isActive: true },
  });

  return jsonOk({ admin: updated });
}
