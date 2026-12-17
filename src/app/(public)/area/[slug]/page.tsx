import { notFound } from "next/navigation";
import { TripStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AreaLiveView, type AreaPageData } from "./area-live-view";

export const dynamic = "force-dynamic";

export default async function AreaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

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
    notFound();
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

  const initialData: AreaPageData = {
    area: {
      id: area.id,
      name: area.name,
      slug: area.slug,
      city: area.city,
      district: area.district,
      centroidLat: area.centroidLat,
      centroidLng: area.centroidLng,
    },
    deliveryPoints,
    activeTrip: activeTrip
      ? {
          id: activeTrip.id,
          sourceName: activeTrip.sourceName,
          volumeLitres: activeTrip.volumeLitres,
          scheduledAt: activeTrip.scheduledAt.toISOString(),
          etaAt: activeTrip.etaAt.toISOString(),
          status: activeTrip.status,
          delayReason: activeTrip.delayReason,
          currentLat: activeTrip.currentLat,
          currentLng: activeTrip.currentLng,
          lastLocationAt: activeTrip.lastLocationAt
            ? activeTrip.lastLocationAt.toISOString()
            : null,
          updatedAt: activeTrip.updatedAt.toISOString(),
          tanker: activeTrip.tanker,
          stops: activeTrip.stops.map((s) => ({
            id: s.id,
            deliveryPointId: s.deliveryPointId,
            stopOrder: s.stopOrder,
            arrivedAt: s.arrivedAt ? s.arrivedAt.toISOString() : null,
            deliveryPoint: s.deliveryPoint,
          })),
        }
      : null,
    recentTrips: recentTrips.map((t) => ({
      id: t.id,
      sourceName: t.sourceName,
      volumeLitres: t.volumeLitres,
      scheduledAt: t.scheduledAt.toISOString(),
      etaAt: t.etaAt.toISOString(),
      status: t.status,
      delayReason: t.delayReason,
      tanker: t.tanker,
    })),
  };

  return <AreaLiveView initialData={initialData} />;
}
