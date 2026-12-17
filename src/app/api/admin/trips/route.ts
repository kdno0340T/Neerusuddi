import type { NextRequest } from "next/server";
import { TripStatus } from "@prisma/client";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { createTripSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { publishAreaEvent } from "@/lib/events";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function GET(request: NextRequest) {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const areaId = authRes.admin.areaId!;
  const { searchParams } = request.nextUrl;
  const statusParam = searchParams.get("status");
  const dateParam = searchParams.get("date");

  const where: {
    areaId: string;
    status?: TripStatus;
    scheduledAt?: { gte: Date; lte: Date };
  } = { areaId };

  if (
    statusParam &&
    Object.values(TripStatus).includes(statusParam as TripStatus)
  ) {
    where.status = statusParam as TripStatus;
  }

  if (dateParam) {
    const start = new Date(`${dateParam}T00:00:00.000Z`);
    const end = new Date(`${dateParam}T23:59:59.999Z`);
    if (!Number.isNaN(start.getTime())) {
      where.scheduledAt = { gte: start, lte: end };
    }
  }

  const trips = await prisma.tankerTrip.findMany({
    where,
    orderBy: [{ scheduledAt: "desc" }],
    include: {
      tanker: {
        select: { id: true, registrationNo: true, driverName: true, capacityLitres: true },
      },
      currentDeliveryPoint: {
        select: { id: true, name: true },
      },
      stops: {
        orderBy: { stopOrder: "asc" },
        include: {
          deliveryPoint: { select: { id: true, name: true, lat: true, lng: true } },
        },
      },
    },
  });

  return jsonOk({ trips });
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const areaId = authRes.admin.areaId!;
  const body = await request.json().catch(() => null);
  const parsed = createTripSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const scheduledAt = new Date(parsed.data.scheduledAt);
  const etaAt = new Date(parsed.data.etaAt);

  if (Number.isNaN(scheduledAt.getTime()) || Number.isNaN(etaAt.getTime())) {
    return jsonError("Enter valid scheduled and ETA timestamps.", 400, "INVALID_DATE");
  }

  // Tolerance: 10 minutes before now
  const minEta = new Date(Date.now() - 10 * 60 * 1000);
  if (etaAt < minEta) {
    return jsonError(
      "Estimated arrival time cannot be in the past.",
      400,
      "ETA_IN_PAST"
    );
  }

  const tanker = await prisma.tanker.findUnique({
    where: { id: parsed.data.tankerId },
  });
  if (!tanker || tanker.areaId !== areaId || !tanker.isActive) {
    return jsonError(
      "Selected tanker is not active in your area.",
      400,
      "INVALID_TANKER"
    );
  }

  if (parsed.data.volumeLitres > tanker.capacityLitres) {
    return jsonError(
      `Volume (${parsed.data.volumeLitres} L) exceeds tanker capacity (${tanker.capacityLitres} L).`,
      400,
      "EXCEEDS_CAPACITY"
    );
  }

  const uniqueStopIds = Array.from(new Set(parsed.data.deliveryPointIds));
  const validStops = await prisma.deliveryPoint.findMany({
    where: { id: { in: uniqueStopIds }, areaId },
  });
  if (validStops.length !== uniqueStopIds.length) {
    return jsonError(
      "One or more selected delivery points do not belong to your area.",
      400,
      "INVALID_STOPS"
    );
  }

  const trip = await prisma.tankerTrip.create({
    data: {
      tankerId: tanker.id,
      areaId,
      createdByAdminId: authRes.admin.id,
      sourceName: parsed.data.sourceName,
      volumeLitres: parsed.data.volumeLitres,
      scheduledAt,
      etaAt,
      status: TripStatus.SCHEDULED,
      notes: parsed.data.notes ?? null,
      stops: {
        create: uniqueStopIds.map((dpId, idx) => ({
          deliveryPointId: dpId,
          stopOrder: idx + 1,
        })),
      },
      events: {
        create: {
          adminId: authRes.admin.id,
          type: "CREATED",
          fromStatus: null,
          toStatus: TripStatus.SCHEDULED,
          note: `Scheduled ${parsed.data.volumeLitres} L from ${parsed.data.sourceName}.`,
        },
      },
    },
    include: {
      tanker: true,
      stops: {
        orderBy: { stopOrder: "asc" },
        include: { deliveryPoint: true },
      },
      events: {
        orderBy: { createdAt: "desc" },
        include: { admin: { select: { adminCode: true, fullName: true } } },
      },
    },
  });

  publishAreaEvent({
    type: "trip.updated",
    areaId,
    tripId: trip.id,
    timestamp: new Date().toISOString(),
  });

  return jsonOk({ trip }, 201);
}
