"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TripStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

const AreaMap = dynamic(
  () => import("@/components/map/area-map").then((m) => m.AreaMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-80 sm:h-96 w-full" />,
  }
);
import {
  formatDateTime,
  formatTime,
  tripStatusLabel,
  tripStatusTone,
} from "@/lib/format";
import { formatDistance, haversineDistanceKm } from "@/lib/geo";
import { cn } from "@/lib/cn";

export interface AreaPageData {
  area: {
    id: string;
    name: string;
    slug: string;
    city: string;
    district: string;
    centroidLat: number;
    centroidLng: number;
  };
  deliveryPoints: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
  }>;
  activeTrip: {
    id: string;
    sourceName: string;
    volumeLitres: number;
    scheduledAt: string;
    etaAt: string;
    status: TripStatus;
    delayReason: string | null;
    currentLat: number | null;
    currentLng: number | null;
    lastLocationAt: string | null;
    updatedAt: string;
    tanker: { registrationNo: string; driverName: string };
    stops: Array<{
      id: string;
      deliveryPointId: string;
      stopOrder: number;
      arrivedAt: string | null;
      deliveryPoint: { id: string; name: string; lat: number; lng: number };
    }>;
  } | null;
  recentTrips: Array<{
    id: string;
    sourceName: string;
    volumeLitres: number;
    scheduledAt: string;
    etaAt: string;
    status: TripStatus;
    delayReason: string | null;
    tanker: { registrationNo: string };
  }>;
}

export function AreaLiveView({ initialData }: { initialData: AreaPageData }) {
  const queryClient = useQueryClient();
  const slug = initialData.area.slug;

  const [selectedStopId, setSelectedStopId] = React.useState<string>(
    initialData.deliveryPoints[0]?.id ?? ""
  );
  const [sseState, setSseState] = React.useState<"connected" | "reconnecting">(
    "connected"
  );
  const [liveHighlight, setLiveHighlight] = React.useState(false);

  const { data } = useQuery<AreaPageData>({
    queryKey: ["public-area", slug],
    queryFn: async () => {
      const res = await fetch(`/api/public/areas/${slug}`);
      if (!res.ok) throw new Error("Failed to refresh area");
      return res.json();
    },
    initialData,
    refetchInterval: sseState === "reconnecting" ? 15_000 : false,
  });

  // SSE subscription with automatic reconnect and 15s polling fallback
  React.useEffect(() => {
    const es = new EventSource(`/api/public/areas/${slug}/stream`);

    const triggerUpdateHighlight = () => {
      setLiveHighlight(true);
      window.setTimeout(() => setLiveHighlight(false), 1200);
    };

    es.addEventListener("connected", () => {
      setSseState("connected");
    });

    es.addEventListener("trip.updated", () => {
      setSseState("connected");
      triggerUpdateHighlight();
      queryClient.invalidateQueries({ queryKey: ["public-area", slug] });
    });

    es.addEventListener("trip.location", (ev) => {
      setSseState("connected");
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as {
          tripId: string;
          lat: number;
          lng: number;
          lastLocationAt: string;
        };
        queryClient.setQueryData<AreaPageData>(["public-area", slug], (prev) => {
          if (!prev || !prev.activeTrip || prev.activeTrip.id !== payload.tripId) {
            return prev;
          }
          return {
            ...prev,
            activeTrip: {
              ...prev.activeTrip,
              currentLat: payload.lat,
              currentLng: payload.lng,
              lastLocationAt: payload.lastLocationAt,
            },
          };
        });
      } catch {
        queryClient.invalidateQueries({ queryKey: ["public-area", slug] });
      }
    });

    es.onerror = () => {
      setSseState("reconnecting");
    };

    return () => {
      es.close();
    };
  }, [slug, queryClient]);

  const activeTrip = data.activeTrip;
  const selectedStop = data.deliveryPoints.find((d) => d.id === selectedStopId);

  const distanceToStop =
    activeTrip?.currentLat != null &&
    activeTrip?.currentLng != null &&
    selectedStop
      ? formatDistance(
          haversineDistanceKm(
            activeTrip.currentLat,
            activeTrip.currentLng,
            selectedStop.lat,
            selectedStop.lng
          )
        )
      : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-text">
              {data.area.name}
            </h1>
            {sseState === "reconnecting" && (
              <Badge tone="delayed">Reconnecting</Badge>
            )}
          </div>
          <p className="text-sm text-text-muted">
            {data.area.city}, {data.area.district}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href={`/complaints/new?area=${data.area.slug}`}>
            <Button variant="terracotta">File a complaint</Button>
          </Link>
          <Link href="/complaints/track">
            <Button variant="outline">Track a complaint</Button>
          </Link>
        </div>
      </div>

      <Card
        className={cn(
          "transition-colors duration-300",
          liveHighlight && "border-accent bg-accent-soft/40"
        )}
      >
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>Current or Next Tanker</CardTitle>
          {activeTrip && (
            <Badge tone={tripStatusTone(activeTrip.status)}>
              {tripStatusLabel(activeTrip.status)}
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          {!activeTrip ? (
            <p className="text-sm text-text-muted">
              No tanker scheduled for this area today.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-text-muted">Tanker</p>
                  <p className="font-mono-tabular text-sm font-semibold text-text">
                    {activeTrip.tanker.registrationNo}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Estimated Arrival</p>
                  <p className="font-mono-tabular text-sm font-semibold text-text">
                    {formatTime(activeTrip.etaAt)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Volume</p>
                  <p className="font-mono-tabular text-sm font-semibold text-text">
                    {activeTrip.volumeLitres.toLocaleString()} L
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Last Update</p>
                  <p className="font-mono-tabular text-sm font-semibold text-text">
                    {formatTime(activeTrip.lastLocationAt ?? activeTrip.updatedAt)}
                  </p>
                </div>
              </div>

              {activeTrip.status === "DELAYED" && activeTrip.delayReason && (
                <div className="rounded-[var(--radius-input)] border border-status-delayed/30 bg-status-delayed-bg px-3 py-2 text-sm text-status-delayed">
                  Delayed: {activeTrip.delayReason}
                </div>
              )}

              {activeTrip.stops.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                    Planned Stops
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeTrip.stops.map((stop) => (
                      <Badge
                        key={stop.id}
                        tone={stop.arrivedAt ? "arrived" : "neutral"}
                      >
                        {stop.stopOrder}. {stop.deliveryPoint.name}
                        {stop.arrivedAt
                          ? ` (${formatTime(stop.arrivedAt)})`
                          : ""}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Live Map</CardTitle>
          {data.deliveryPoints.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-56">
                <Select
                  aria-label="Select your delivery stop"
                  value={selectedStopId}
                  onChange={(e) => setSelectedStopId(e.target.value)}
                >
                  {data.deliveryPoints.map((dp) => (
                    <option key={dp.id} value={dp.id}>
                      {dp.name}
                    </option>
                  ))}
                </Select>
              </div>
              {distanceToStop && (
                <span className="font-mono-tabular text-xs font-medium text-accent">
                  Tanker is {distanceToStop} away
                </span>
              )}
            </div>
          )}
        </CardHeader>
        <CardContent>
          <AreaMap
            center={[data.area.centroidLng, data.area.centroidLat]}
            zoom={13.8}
            className="h-80 sm:h-96"
            deliveryPoints={data.deliveryPoints.map((dp) => {
              const tripStop = activeTrip?.stops.find(
                (s) => s.deliveryPointId === dp.id
              );
              return {
                ...dp,
                selected: dp.id === selectedStopId,
                arrived: Boolean(tripStop?.arrivedAt),
              };
            })}
            tankerPosition={
              activeTrip?.currentLat != null && activeTrip?.currentLng != null
                ? {
                    lat: activeTrip.currentLat,
                    lng: activeTrip.currentLng,
                    label: activeTrip.tanker.registrationNo,
                  }
                : null
            }
            onStopClick={(id) => setSelectedStopId(id)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Trips (Last 7 Days)</CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentTrips.length === 0 ? (
            <p className="text-sm text-text-muted">
              No tanker trips recorded in the last 7 days.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-[var(--radius-input)] border border-border">
              {data.recentTrips.map((trip) => (
                <li
                  key={trip.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-mono-tabular font-medium text-text">
                      {trip.tanker.registrationNo} ·{" "}
                      {trip.volumeLitres.toLocaleString()} L
                    </p>
                    <p className="text-xs text-text-muted">
                      {trip.sourceName} · {formatDateTime(trip.etaAt)}
                    </p>
                  </div>
                  <Badge tone={tripStatusTone(trip.status)}>
                    {tripStatusLabel(trip.status)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
