import { ComplaintStatus, TripStatus } from "@prisma/client";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { jsonOk } from "@/lib/api-response";

export async function GET() {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const areaId = authRes.admin.areaId!;
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const [area, todaysTrips, nextTrip, complaintCounts, deliveryPoints] =
    await Promise.all([
      prisma.area.findUnique({
        where: { id: areaId },
        select: { id: true, name: true, slug: true, centroidLat: true, centroidLng: true },
      }),
      prisma.tankerTrip.findMany({
        where: {
          areaId,
          scheduledAt: { gte: startOfDay, lte: endOfDay },
        },
        orderBy: { etaAt: "asc" },
        include: {
          tanker: { select: { registrationNo: true, driverName: true } },
        },
      }),
      prisma.tankerTrip.findFirst({
        where: {
          areaId,
          status: { in: [TripStatus.DISPATCHED, TripStatus.DELAYED, TripStatus.SCHEDULED] },
        },
        orderBy: { etaAt: "asc" },
        include: {
          tanker: { select: { registrationNo: true, driverName: true } },
        },
      }),
      prisma.complaint.groupBy({
        by: ["status"],
        where: { areaId },
        _count: { _all: true },
      }),
      prisma.deliveryPoint.findMany({
        where: { areaId },
        orderBy: { name: "asc" },
      }),
    ]);

  const byStatus: Record<ComplaintStatus, number> = {
    OPEN: 0,
    ACKNOWLEDGED: 0,
    IN_PROGRESS: 0,
    RESOLVED: 0,
    REJECTED: 0,
  };
  for (const row of complaintCounts) {
    byStatus[row.status] = row._count._all;
  }

  return jsonOk({
    area,
    todaysTrips,
    nextTrip,
    openComplaintsCount:
      byStatus.OPEN + byStatus.ACKNOWLEDGED + byStatus.IN_PROGRESS,
    complaintsByStatus: byStatus,
    deliveryPoints,
  });
}
