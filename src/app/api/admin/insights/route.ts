import { TripStatus } from "@prisma/client";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { jsonOk } from "@/lib/api-response";

export async function GET() {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const areaId = authRes.admin.areaId!;
  const fourWeeksAgo = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000);

  const [deliveryPoints, complaints, trips] = await Promise.all([
    prisma.deliveryPoint.findMany({
      where: { areaId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        _count: { select: { complaints: true } },
      },
    }),
    prisma.complaint.findMany({
      where: { areaId, createdAt: { gte: fourWeeksAgo } },
      select: { createdAt: true },
    }),
    prisma.tankerTrip.groupBy({
      by: ["status"],
      where: { areaId },
      _count: { _all: true },
    }),
  ]);

  // Bucket complaints into 4 weekly windows (Week -3 .. Current week)
  const now = Date.now();
  const weekBuckets = [
    { label: "3 weeks ago", count: 0 },
    { label: "2 weeks ago", count: 0 },
    { label: "Last week", count: 0 },
    { label: "This week", count: 0 },
  ];

  for (const c of complaints) {
    const ageDays = (now - c.createdAt.getTime()) / (24 * 60 * 60 * 1000);
    const idx = Math.min(3, Math.max(0, 3 - Math.floor(ageDays / 7)));
    weekBuckets[idx]!.count += 1;
  }

  let onTimeCount = 0;
  let delayedCount = 0;
  let cancelledCount = 0;
  for (const row of trips) {
    if (
      row.status === TripStatus.ARRIVED ||
      row.status === TripStatus.COMPLETED
    ) {
      onTimeCount += row._count._all;
    } else if (row.status === TripStatus.DELAYED) {
      delayedCount += row._count._all;
    } else if (row.status === TripStatus.CANCELLED) {
      cancelledCount += row._count._all;
    }
  }

  return jsonOk({
    complaintsPerStop: deliveryPoints.map((dp) => ({
      id: dp.id,
      name: dp.name,
      count: dp._count.complaints,
    })),
    complaintsPerWeek: weekBuckets,
    tripPerformance: {
      onTimeCount,
      delayedCount,
      cancelledCount,
    },
  });
}
