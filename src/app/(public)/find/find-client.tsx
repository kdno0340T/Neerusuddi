"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { TripStatus } from "@prisma/client";
import { MapPin, Navigation } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTime, tripStatusLabel, tripStatusTone } from "@/lib/format";
import { formatDistance, haversineDistanceKm } from "@/lib/geo";

const AreaMap = dynamic(
  () => import("@/components/map/area-map").then((m) => m.AreaMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full" />,
  }
);

export interface FindAreaRecord {
  id: string;
  name: string;
  slug: string;
  centroidLat: number;
  centroidLng: number;
  deliveryPoints: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
  }>;
  activeTrip: {
    id: string;
    status: TripStatus;
    etaAt: string;
    volumeLitres: number;
    delayReason: string | null;
    currentLat: number | null;
    currentLng: number | null;
    tanker: { registrationNo: string };
    stops: Array<{
      id: string;
      stopOrder: number;
      arrivedAt: string | null;
      deliveryPoint: { id: string; name: string; lat: number; lng: number };
    }>;
  } | null;
}

const MANGALURU_COVERAGE_KM = 25;

export function FindClient({ areas }: { areas: FindAreaRecord[] }) {
  const [selectedAreaId, setSelectedAreaId] = React.useState<string>("");
  const [locating, setLocating] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [showPicker, setShowPicker] = React.useState(false);
  const [flyToCoords, setFlyToCoords] = React.useState<[number, number] | null>(
    null
  );

  const selectedArea = areas.find((a) => a.id === selectedAreaId) ?? null;

  function selectArea(area: FindAreaRecord) {
    setSelectedAreaId(area.id);
    setFlyToCoords([area.centroidLng, area.centroidLat]);
    setShowPicker(false);
  }

  function handleAllowLocation() {
    if (!navigator.geolocation) {
      setStatusMessage(
        "Location is not supported in this browser. Choose your area below."
      );
      setShowPicker(true);
      return;
    }

    setLocating(true);
    setStatusMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;

        let nearest: FindAreaRecord | null = null;
        let minKm = Infinity;
        for (const area of areas) {
          const km = haversineDistanceKm(
            latitude,
            longitude,
            area.centroidLat,
            area.centroidLng
          );
          if (km < minKm) {
            minKm = km;
            nearest = area;
          }
        }

        if (!nearest || minKm > MANGALURU_COVERAGE_KM) {
          setSelectedAreaId("");
          setStatusMessage(
            "Your location is outside the Mangaluru pilot coverage area. Choose an area manually below."
          );
          setShowPicker(true);
          return;
        }

        setStatusMessage(
          `Nearest service area: ${nearest.name} (${formatDistance(minKm)} from area centre).`
        );
        selectArea(nearest);
      },
      () => {
        setLocating(false);
        setStatusMessage(
          "Location access was denied or unavailable. Choose your area manually below."
        );
        setShowPicker(true);
      },
      { enableHighAccuracy: false, timeout: 10_000 }
    );
  }

  const trip = selectedArea?.activeTrip ?? null;
  const nextPendingStop =
    trip?.stops.find((s) => !s.arrivedAt) ?? trip?.stops[0] ?? null;

  const distanceToNextStop =
    trip?.currentLat != null && trip?.currentLng != null && nextPendingStop
      ? formatDistance(
          haversineDistanceKm(
            trip.currentLat,
            trip.currentLng,
            nextPendingStop.deliveryPoint.lat,
            nextPendingStop.deliveryPoint.lng
          )
        )
      : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-text">
          Find Your Water Tanker
        </h1>
        <p className="text-sm text-text-muted">
          Allow browser location once to match your nearest Mangaluru area. Your
          coordinates stay in your browser and are never sent to the server.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-deep-sea">
              <Navigation className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-medium text-text">
                Detect nearest Mangaluru service area
              </p>
              <p className="text-xs text-text-muted">
                Used only to compute distance locally via Haversine.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button onClick={handleAllowLocation} disabled={locating}>
              {locating ? "Checking location..." : "Allow location"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowPicker((prev) => !prev)}
            >
              {selectedArea ? "Change area" : "Pick area manually"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {statusMessage && (
        <div
          role="status"
          className="rounded-[var(--radius-input)] border border-border bg-surface px-4 py-3 text-sm text-text"
        >
          {statusMessage}
        </div>
      )}

      {(showPicker || !selectedArea) && (
        <Card>
          <CardHeader>
            <CardTitle>Choose Your Area</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-w-sm">
              <Select
                aria-label="Select Mangaluru area"
                value={selectedAreaId}
                onChange={(e) => {
                  const found = areas.find((a) => a.id === e.target.value);
                  if (found) selectArea(found);
                }}
              >
                <option value="">Select a locality...</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {areas.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => selectArea(a)}
                  className="flex min-h-[44px] items-center gap-2 rounded-[var(--radius-input)] border border-border bg-bg px-3 py-2 text-left text-sm font-medium text-text transition-colors duration-150 hover:border-border-strong hover:bg-accent-soft cursor-pointer"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{a.name}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {selectedArea && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>{selectedArea.name}</CardTitle>
                <button
                  type="button"
                  onClick={() => setShowPicker(true)}
                  className="mt-1 inline-flex min-h-[44px] items-center text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  Change area
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/complaints/new?area=${selectedArea.slug}`}>
                  <Button variant="terracotta" size="sm">
                    File a complaint
                  </Button>
                </Link>
                <Link href={`/area/${selectedArea.slug}`}>
                  <Button variant="outline" size="sm">
                    Open full area page
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {!trip ? (
                <p className="text-sm text-text-muted">
                  No tanker scheduled for this area today.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular text-sm font-semibold text-text">
                      Tanker {trip.tanker.registrationNo} ·{" "}
                      {trip.volumeLitres.toLocaleString()} L
                    </span>
                    <Badge tone={tripStatusTone(trip.status)}>
                      {tripStatusLabel(trip.status)}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-[var(--radius-input)] border border-border bg-bg p-3">
                      <p className="text-xs text-text-muted">Estimated Arrival</p>
                      <p className="font-mono-tabular text-sm font-semibold text-text">
                        {formatTime(trip.etaAt)}
                      </p>
                    </div>
                    <div className="rounded-[var(--radius-input)] border border-border bg-bg p-3">
                      <p className="text-xs text-text-muted">Next Stop</p>
                      <p className="text-sm font-semibold text-text">
                        {nextPendingStop?.deliveryPoint.name ?? "All stops reached"}
                      </p>
                    </div>
                    <div className="rounded-[var(--radius-input)] border border-border bg-bg p-3">
                      <p className="text-xs text-text-muted">
                        Distance to Next Stop
                      </p>
                      <p className="font-mono-tabular text-sm font-semibold text-accent">
                        {distanceToNextStop ?? "Awaiting GPS update"}
                      </p>
                    </div>
                  </div>

                  {trip.status === "DELAYED" && trip.delayReason && (
                    <div className="rounded-[var(--radius-input)] border border-status-delayed/30 bg-status-delayed-bg px-3.5 py-2.5 text-sm text-status-delayed">
                      Delayed: {trip.delayReason}
                    </div>
                  )}

                  {trip.stops.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                        Planned Stops
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {trip.stops.map((s) => (
                          <Badge
                            key={s.id}
                            tone={s.arrivedAt ? "arrived" : "neutral"}
                          >
                            {s.stopOrder}. {s.deliveryPoint.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <AreaMap
            center={[selectedArea.centroidLng, selectedArea.centroidLat]}
            flyToCenter={flyToCoords}
            flyToZoom={13.8}
            className="h-72 sm:h-80"
            deliveryPoints={selectedArea.deliveryPoints}
            tankerPosition={
              trip?.currentLat != null && trip?.currentLng != null
                ? {
                    lat: trip.currentLat,
                    lng: trip.currentLng,
                    label: trip.tanker.registrationNo,
                  }
                : null
            }
          />
        </div>
      )}
    </div>
  );
}
