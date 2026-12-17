import type { NextRequest } from "next/server";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk } from "@/lib/api-response";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const { id } = await context.params;
  const existing = await prisma.deliveryPoint.findUnique({ where: { id } });
  if (!existing || existing.areaId !== authRes.admin.areaId) {
    return jsonError("Delivery point not found in your area.", 404, "NOT_FOUND");
  }

  const usedInStops = await prisma.tripDeliveryPoint.count({
    where: { deliveryPointId: id },
  });
  if (usedInStops > 0) {
    return jsonError(
      "This delivery point is referenced by existing trips and cannot be removed.",
      409,
      "IN_USE"
    );
  }

  await prisma.deliveryPoint.delete({ where: { id } });
  return jsonOk({ ok: true });
}
