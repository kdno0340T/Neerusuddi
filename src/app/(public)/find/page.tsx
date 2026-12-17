import { TripStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { FindClient, type FindAreaRecord } from "./find-client";

export const dynamic = "force-dynamic";

export default async function FindPage() {
  const dbAreas = await prisma.area.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      centroidLat: true,
      centroidLng: true,
      deliveryPoints: {
        orderBy: { name: "asc" },
        select: { id: true, name: true, lat: true, lng: true },
      },
      trips: {
        where: {
          status: {
            in: [
              TripStatus.DISPATCHED,
              TripStatus.DELAYED,
              TripStatus.SCHEDULED,
              TripStatus.ARRIVED,
            ],
          },
        },
        orderBy: [{ status: "asc" }, { etaAt: "asc" }],
        take: 1,
        include: {
          tanker: { select: { registrationNo: true } },
          stops: {
            orderBy: { stopOrder: "asc" },
            include: {
              deliveryPoint: {
                select: { id: true, name: true, lat: true, lng: true },
              },
            },
          },
        },
      },
    },
  });

  const areas: FindAreaRecord[] = dbAreas.map((a) => {
    const trip = a.trips[0] ?? null;
    return {
      id: a.id,
      name: a.name,
      slug: a.slug,
      centroidLat: a.centroidLat,
      centroidLng: a.centroidLng,
      deliveryPoints: a.deliveryPoints,
      activeTrip: trip
        ? {
            id: trip.id,
            status: trip.status,
            etaAt: trip.etaAt.toISOString(),
            volumeLitres: trip.volumeLitres,
            delayReason: trip.delayReason,
            currentLat: trip.currentLat,
            currentLng: trip.currentLng,
            tanker: trip.tanker,
            stops: trip.stops.map((s) => ({
              id: s.id,
              stopOrder: s.stopOrder,
              arrivedAt: s.arrivedAt ? s.arrivedAt.toISOString() : null,
              deliveryPoint: s.deliveryPoint,
            })),
          }
        : null,
    };
  });

  return <FindClient areas={areas} />;
}
