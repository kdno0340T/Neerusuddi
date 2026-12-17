import type { NextRequest } from "next/server";
import { AdminRole } from "@prisma/client";
import { requireSuperAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { createAreaAdminSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function GET() {
  const authRes = await requireSuperAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const admins = await prisma.admin.findMany({
    orderBy: [{ role: "desc" }, { adminCode: "asc" }],
    select: {
      id: true,
      adminCode: true,
      fullName: true,
      phone: true,
      role: true,
      areaId: true,
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: true,
      lockedUntil: true,
      area: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  return jsonOk({ admins });
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireSuperAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = createAreaAdminSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const [existingCode, area] = await Promise.all([
    prisma.admin.findUnique({ where: { adminCode: parsed.data.adminCode } }),
    prisma.area.findUnique({ where: { id: parsed.data.areaId } }),
  ]);

  if (existingCode) {
    return jsonError("Admin ID already exists.", 409, "CONFLICT");
  }
  if (!area) {
    return jsonError("Selected area was not found.", 404, "AREA_NOT_FOUND");
  }

  const passwordHash = await hashPassword(parsed.data.temporaryPassword);
  const created = await prisma.admin.create({
    data: {
      adminCode: parsed.data.adminCode,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      passwordHash,
      role: AdminRole.AREA_ADMIN,
      areaId: area.id,
      isActive: true,
      mustChangePassword: true,
    },
    select: {
      id: true,
      adminCode: true,
      fullName: true,
      phone: true,
      role: true,
      areaId: true,
      isActive: true,
      mustChangePassword: true,
      area: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  return jsonOk({ admin: created }, 201);
}
