import { getHotspotsAndRankings } from "@/lib/hotspots";
import { Card, CardContent } from "@/components/ui/card";
import { CityClient } from "./city-client";

export const dynamic = "force-dynamic";

export default async function CityPage() {
  try {
    const { areas, heatmapPoints } = await getHotspotsAndRankings();
    return <CityClient areas={areas} heatmapPoints={heatmapPoints} />;
  } catch {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Card>
          <CardContent className="text-sm text-status-cancelled">
            Database connection unavailable. Start PostgreSQL and run migrations
            to load city hotspots.
          </CardContent>
        </Card>
      </div>
    );
  }
}
