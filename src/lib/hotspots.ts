import { ComplaintStatus, TripStatus } from "@prisma/client";
import { prisma } from "./db";

export const UNRESOLVED_COMPLAINT_STATUSES: ComplaintStatus[] = [
  ComplaintStatus.OPEN,
  ComplaintStatus.ACKNOWLEDGED,
  ComplaintStatus.IN_PROGRESS,
];

export interface AreaSeveritySummary {
  id: string;
  name: string;
  slug: string;
  city: string;
  centroidLat: number;
  centroidLng: number;
  unresolvedComplaints14d: number;
  delayedOrCancelledTrips14d: number;
  severityScore: number;
}

export interface HotspotPoint {
  lat: number;
  lng: number;
  weight: number;
}

/**
 * Compute recency weight in [0.2, 1.0] for a complaint within the 14-day window.
 */
export function computeComplaintRecencyWeight(
  createdAt: Date,
  now: Date = new Date()
): number {
  const ageDays = Math.max(
    0,
    (now.getTime() - createdAt.getTime()) / (24 * 60 * 60 * 1000)
  );
  return Math.max(0.2, Math.min(1, 1 - ageDays / 15));
}

/**
 * Compute area severity score:
 * unresolved complaints in last 14 days + delayed or cancelled trips in last 14 days.
 */
export function computeSeverityScore(
  unresolvedComplaints14d: number,
  delayedOrCancelledTrips14d: number
): number {
  return unresolvedComplaints14d + delayedOrCancelledTrips14d;
}

export async function getHotspotsAndRankings(): Promise<{
  areas: AreaSeveritySummary[];
  heatmapPoints: HotspotPoint[];
}> {
  const now = new Date();
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const [dbAreas, unresolvedComplaints, disruptedTrips] = await Promise.all([
    prisma.area.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        city: true,
        centroidLat: true,
        centroidLng: true,
      },
    }),
    prisma.complaint.findMany({
      where: {
        status: { in: UNRESOLVED_COMPLAINT_STATUSES },
        createdAt: { gte: fourteenDaysAgo },
      },
      select: {
        areaId: true,
        lat: true,
        lng: true,
        createdAt: true,
        deliveryPoint: { select: { lat: true, lng: true } },
        area: { select: { centroidLat: true, centroidLng: true } },
      },
    }),
    prisma.tankerTrip.groupBy({
      by: ["areaId"],
      where: {
        status: { in: [TripStatus.DELAYED, TripStatus.CANCELLED] },
        scheduledAt: { gte: fourteenDaysAgo },
      },
      _count: { _all: true },
    }),
  ]);

  const complaintCounts = new Map<string, number>();
  const heatmapPoints: HotspotPoint[] = [];

  for (const c of unresolvedComplaints) {
    complaintCounts.set(c.areaId, (complaintCounts.get(c.areaId) ?? 0) + 1);
    const lat = c.lat ?? c.deliveryPoint?.lat ?? c.area.centroidLat;
    const lng = c.lng ?? c.deliveryPoint?.lng ?? c.area.centroidLng;
    heatmapPoints.push({
      lat,
      lng,
      weight: computeComplaintRecencyWeight(c.createdAt, now),
    });
  }

  const tripCounts = new Map<string, number>();
  for (const t of disruptedTrips) {
    tripCounts.set(t.areaId, t._count._all);
  }

  const areas: AreaSeveritySummary[] = dbAreas
    .map((a) => {
      const unresolved14d = complaintCounts.get(a.id) ?? 0;
      const disrupted14d = tripCounts.get(a.id) ?? 0;
      return {
        ...a,
        unresolvedComplaints14d: unresolved14d,
        delayedOrCancelledTrips14d: disrupted14d,
        severityScore: computeSeverityScore(unresolved14d, disrupted14d),
      };
    })
    .sort((a, b) => b.severityScore - a.severityScore || a.name.localeCompare(b.name));

  return { areas, heatmapPoints };
}
