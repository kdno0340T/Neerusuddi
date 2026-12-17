import type { NextRequest } from "next/server";
import { requireSuperAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { resetAdminPasswordSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireSuperAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = resetAdminPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const target = await prisma.admin.findUnique({ where: { id } });
  if (!target) {
    return jsonError("Admin account not found.", 404, "NOT_FOUND");
  }

  const passwordHash = await hashPassword(parsed.data.temporaryPassword);
  await prisma.admin.update({
    where: { id },
    data: {
      passwordHash,
      mustChangePassword: true,
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });

  return jsonOk({ ok: true });
}
