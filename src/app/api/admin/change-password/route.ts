import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { changePasswordSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const admin = await prisma.admin.findUnique({
    where: { id: authRes.admin.id },
    select: { id: true, passwordHash: true },
  });

  if (!admin) {
    return jsonError("Admin account not found.", 404, "NOT_FOUND");
  }

  const valid = await verifyPassword(
    admin.passwordHash,
    parsed.data.currentPassword
  );
  if (!valid) {
    return jsonError(
      "Current password is incorrect.",
      400,
      "INVALID_CURRENT_PASSWORD"
    );
  }

  const nextHash = await hashPassword(parsed.data.newPassword);
  await prisma.admin.update({
    where: { id: admin.id },
    data: {
      passwordHash: nextHash,
      mustChangePassword: false,
    },
  });

  return jsonOk({ ok: true });
}
