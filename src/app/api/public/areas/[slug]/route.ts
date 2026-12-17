import type { NextRequest } from "next/server";
import { TripStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  const area = await prisma.area.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      district: true,
      centroidLat: true,
      centroidLng: true,
      isActive: true,
    },
  });

  if (!area || !area.isActive) {
    return jsonError("Area not found.", 404, "NOT_FOUND");
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [deliveryPoints, activeTrip, recentTrips] = await Promise.all([
    prisma.deliveryPoint.findMany({
      where: { areaId: area.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true, lat: true, lng: true },
    }),
    prisma.tankerTrip.findFirst({
      where: {
        areaId: area.id,
        status: {
          in: [
            TripStatus.DISPATCHED,
            TripStatus.DELAYED,
            TripStatus.SCHEDULED,
            TripStatus.ARRIVED,
          ],
        },
      },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        tanker: { select: { registrationNo: true, driverName: true } },
        stops: {
          orderBy: { stopOrder: "asc" },
          include: {
            deliveryPoint: { select: { id: true, name: true, lat: true, lng: true } },
          },
        },
      },
    }),
    prisma.tankerTrip.findMany({
      where: {
        areaId: area.id,
        scheduledAt: { gte: sevenDaysAgo },
      },
      orderBy: { scheduledAt: "desc" },
      take: 15,
      include: {
        tanker: { select: { registrationNo: true } },
      },
    }),
  ]);

  return jsonOk({
    area,
    deliveryPoints,
    activeTrip,
    recentTrips,
  });
}
