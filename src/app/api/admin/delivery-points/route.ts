import type { NextRequest } from "next/server";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { deliveryPointSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function GET() {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const areaId = authRes.admin.areaId!;
  const [area, deliveryPoints] = await Promise.all([
    prisma.area.findUnique({
      where: { id: areaId },
      select: { id: true, name: true, centroidLat: true, centroidLng: true },
    }),
    prisma.deliveryPoint.findMany({
      where: { areaId },
      orderBy: { name: "asc" },
    }),
  ]);

  return jsonOk({ area, deliveryPoints });
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = deliveryPointSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const deliveryPoint = await prisma.deliveryPoint.create({
    data: {
      ...parsed.data,
      areaId: authRes.admin.areaId!,
    },
  });

  return jsonOk({ deliveryPoint }, 201);
}
