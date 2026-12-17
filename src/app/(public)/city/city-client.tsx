"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { AreaSeveritySummary, HotspotPoint } from "@/lib/hotspots";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const AreaMap = dynamic(
  () => import("@/components/map/area-map").then((m) => m.AreaMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-80 sm:h-[440px] w-full" />,
  }
);

export function CityClient({
  areas,
  heatmapPoints,
}: {
  areas: AreaSeveritySummary[];
  heatmapPoints: HotspotPoint[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  const filteredAreas = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return areas;
    return areas.filter(
      (a) =>
        a.name.toLowerCase().includes(q) || a.city.toLowerCase().includes(q)
    );
  }, [areas, query]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-text">
            Mangaluru City Hotspot Map
          </h1>
          <p className="text-sm text-text-muted">
            Hover or tap any area pin to inspect its severity score and open its
            live tanker schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/complaints/new">
            <Button variant="terracotta">File a complaint</Button>
          </Link>
          <Link href="/complaints/track">
            <Button variant="outline">Track a complaint</Button>
          </Link>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Search area"
          placeholder="Search locality (e.g., Kadri, Surathkal)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Unresolved Complaints Heatmap (14 Days)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <AreaMap
              center={[74.856, 12.905]}
              zoom={11.5}
              className="h-80 sm:h-[440px]"
              heatmapPoints={heatmapPoints}
              areaMarkers={areas.map((a) => ({
                slug: a.slug,
                name: a.name,
                lat: a.centroidLat,
                lng: a.centroidLng,
                score: a.severityScore,
              }))}
              fitAreaBounds
              showLegend
              onAreaClick={(slug) => router.push(`/area/${slug}`)}
            />
            <p className="text-xs text-text-muted">
              Severity score = unresolved complaints (last 14 days) + delayed or
              cancelled trips (last 14 days).
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Area Severity Ranking</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredAreas.length === 0 ? (
              <p className="text-sm text-text-muted">
                No areas match &ldquo;{query}&rdquo;.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-[var(--radius-input)] border border-border">
                {filteredAreas.map((area, idx) => (
                  <li key={area.id}>
                    <Link
                      href={`/area/${area.slug}`}
                      className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-bg"
                    >
                      <div>
                        <p className="text-sm font-semibold text-text">
                          {idx + 1}. {area.name}
                        </p>
                        <p className="font-mono-tabular text-xs text-text-muted">
                          {area.unresolvedComplaints14d} open ·{" "}
                          {area.delayedOrCancelledTrips14d} disrupted trips
                        </p>
                      </div>
                      <Badge
                        tone={
                          area.severityScore >= 5
                            ? "cancelled"
                            : area.severityScore >= 2
                              ? "delayed"
                              : "arrived"
                        }
                        className="font-mono-tabular"
                      >
                        Score {area.severityScore}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
