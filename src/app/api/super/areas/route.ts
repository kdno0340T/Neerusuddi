import type { NextRequest } from "next/server";
import { requireSuperAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { createAreaSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function GET() {
  const authRes = await requireSuperAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const areas = await prisma.area.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { admins: true, tankers: true, deliveryPoints: true },
      },
    },
  });

  return jsonOk({ areas });
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireSuperAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = createAreaSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const existing = await prisma.area.findUnique({
    where: { slug: parsed.data.slug },
  });
  if (existing) {
    return jsonError("An area with this slug already exists.", 409, "CONFLICT");
  }

  const area = await prisma.area.create({
    data: parsed.data,
  });

  return jsonOk({ area }, 201);
}
