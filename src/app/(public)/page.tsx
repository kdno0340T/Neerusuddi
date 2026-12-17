import { ComplaintStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getHotspotsAndRankings } from "@/lib/hotspots";
import { Card, CardContent } from "@/components/ui/card";
import { LandingClient } from "./landing-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const [{ areas, heatmapPoints }, tripsToday, openComplaints] =
      await Promise.all([
        getHotspotsAndRankings(),
        prisma.tankerTrip.count({
          where: { scheduledAt: { gte: startOfDay, lte: endOfDay } },
        }),
        prisma.complaint.count({
          where: {
            status: {
              in: [
                ComplaintStatus.OPEN,
                ComplaintStatus.ACKNOWLEDGED,
                ComplaintStatus.IN_PROGRESS,
              ],
            },
          },
        }),
      ]);

    return (
      <LandingClient
        stats={{
          areasServed: areas.length,
          tripsToday,
          openComplaints,
        }}
        areas={areas}
        heatmapPoints={heatmapPoints}
      />
    );
  } catch {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Card>
          <CardContent className="text-sm text-status-cancelled">
            Database connection unavailable. Start PostgreSQL and run migrations
            to load active areas.
          </CardContent>
        </Card>
      </div>
    );
  }
}
