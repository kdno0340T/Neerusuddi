import type { NextRequest } from "next/server";
import { TripStatus } from "@prisma/client";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { updateTripLocationSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { publishAreaEvent } from "@/lib/events";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const { id } = await context.params;
  const existing = await prisma.tankerTrip.findUnique({ where: { id } });
  if (!existing || existing.areaId !== authRes.admin.areaId) {
    return jsonError("Trip not found in your area.", 404, "NOT_FOUND");
  }

  if (
    existing.status !== TripStatus.DISPATCHED &&
    existing.status !== TripStatus.DELAYED
  ) {
    return jsonError(
      "Live location updates are only allowed for dispatched or delayed trips.",
      400,
      "INVALID_TRIP_STATE"
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = updateTripLocationSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const now = new Date();
  const updated = await prisma.tankerTrip.update({
    where: { id },
    data: {
      currentLat: parsed.data.lat,
      currentLng: parsed.data.lng,
      lastLocationAt: now,
    },
  });

  publishAreaEvent({
    type: "trip.location",
    areaId: existing.areaId,
    tripId: id,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    lastLocationAt: now.toISOString(),
  });

  return jsonOk({
    lat: updated.currentLat,
    lng: updated.currentLng,
    lastLocationAt: now.toISOString(),
  });
}
