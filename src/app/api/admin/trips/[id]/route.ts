import type { NextRequest } from "next/server";
import { TripStatus } from "@prisma/client";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { updateTripSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { publishAreaEvent } from "@/lib/events";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const { id } = await context.params;
  const trip = await prisma.tankerTrip.findUnique({
    where: { id },
    include: {
      area: { select: { id: true, name: true, centroidLat: true, centroidLng: true } },
      tanker: true,
      currentDeliveryPoint: true,
      stops: {
        orderBy: { stopOrder: "asc" },
        include: { deliveryPoint: true },
      },
      events: {
        orderBy: { createdAt: "desc" },
        include: { admin: { select: { id: true, adminCode: true, fullName: true } } },
      },
    },
  });

  if (!trip || trip.areaId !== authRes.admin.areaId) {
    return jsonError("Trip not found in your area.", 404, "NOT_FOUND");
  }

  return jsonOk({ trip });
}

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
  const existing = await prisma.tankerTrip.findUnique({
    where: { id },
    include: { stops: true },
  });
  if (!existing || existing.areaId !== authRes.admin.areaId) {
    return jsonError("Trip not found in your area.", 404, "NOT_FOUND");
  }

  const body = await request.json().catch(() => null);
  const parsed = updateTripSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const nextStatus = parsed.data.status ?? existing.status;
  if (
    nextStatus === TripStatus.DELAYED &&
    !parsed.data.delayReason &&
    !existing.delayReason
  ) {
    return jsonError(
      "Enter a delay reason when marking a trip delayed.",
      400,
      "DELAY_REASON_REQUIRED"
    );
  }

  let nextEta = existing.etaAt;
  if (parsed.data.etaAt) {
    const parsedEta = new Date(parsed.data.etaAt);
    if (Number.isNaN(parsedEta.getTime())) {
      return jsonError("Invalid ETA timestamp.", 400, "INVALID_DATE");
    }
    nextEta = parsedEta;
  }

  if (parsed.data.currentDeliveryPointId) {
    const dp = await prisma.deliveryPoint.findUnique({
      where: { id: parsed.data.currentDeliveryPointId },
    });
    if (!dp || dp.areaId !== authRes.admin.areaId) {
      return jsonError(
        "Delivery point does not belong to your area.",
        400,
        "INVALID_STOP"
      );
    }
  }

  if (parsed.data.markStopArrivedId) {
    await prisma.tripDeliveryPoint.updateMany({
      where: {
        tripId: id,
        deliveryPointId: parsed.data.markStopArrivedId,
      },
      data: { arrivedAt: new Date() },
    });
  }

  const updated = await prisma.tankerTrip.update({
    where: { id },
    data: {
      status: nextStatus,
      delayReason:
        parsed.data.delayReason !== undefined
          ? parsed.data.delayReason
          : existing.delayReason,
      etaAt: nextEta,
      currentDeliveryPointId:
        parsed.data.currentDeliveryPointId !== undefined
          ? parsed.data.currentDeliveryPointId
          : parsed.data.markStopArrivedId ?? existing.currentDeliveryPointId,
    },
    include: {
      tanker: true,
      currentDeliveryPoint: true,
      stops: {
        orderBy: { stopOrder: "asc" },
        include: { deliveryPoint: true },
      },
      events: {
        orderBy: { createdAt: "desc" },
        include: { admin: { select: { id: true, adminCode: true, fullName: true } } },
      },
    },
  });

  const eventNoteParts: string[] = [];
  if (parsed.data.note) eventNoteParts.push(parsed.data.note);
  if (parsed.data.delayReason) eventNoteParts.push(`Reason: ${parsed.data.delayReason}`);
  if (parsed.data.markStopArrivedId) {
    const stop = updated.stops.find(
      (s) => s.deliveryPointId === parsed.data.markStopArrivedId
    );
    if (stop) eventNoteParts.push(`Reached stop: ${stop.deliveryPoint.name}`);
  }

  await prisma.tripEvent.create({
    data: {
      tripId: id,
      adminId: authRes.admin.id,
      type:
        nextStatus !== existing.status ? "STATUS_CHANGED" : "TRIP_UPDATED",
      fromStatus: existing.status,
      toStatus: nextStatus,
      note:
        eventNoteParts.join(" · ") ||
        `Trip updated (${nextStatus}).`,
    },
  });

  publishAreaEvent({
    type: "trip.updated",
    areaId: existing.areaId,
    tripId: id,
    timestamp: new Date().toISOString(),
  });

  const refreshed = await prisma.tankerTrip.findUnique({
    where: { id },
    include: {
      area: { select: { id: true, name: true, centroidLat: true, centroidLng: true } },
      tanker: true,
      currentDeliveryPoint: true,
      stops: {
        orderBy: { stopOrder: "asc" },
        include: { deliveryPoint: true },
      },
      events: {
        orderBy: { createdAt: "desc" },
        include: { admin: { select: { id: true, adminCode: true, fullName: true } } },
      },
    },
  });

  return jsonOk({ trip: refreshed });
}
