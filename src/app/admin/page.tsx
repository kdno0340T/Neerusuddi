"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaMap } from "@/components/map/area-map";
import { formatTime, tripStatusLabel, tripStatusTone } from "@/lib/format";
import type { ComplaintStatus, TripStatus } from "@prisma/client";

interface DashboardResponse {
  area: {
    id: string;
    name: string;
    slug: string;
    centroidLat: number;
    centroidLng: number;
  };
  todaysTrips: Array<{
    id: string;
    status: TripStatus;
    etaAt: string;
    volumeLitres: number;
    sourceName: string;
    tanker: { registrationNo: string; driverName: string };
  }>;
  nextTrip: {
    id: string;
    status: TripStatus;
    etaAt: string;
    volumeLitres: number;
    currentLat: number | null;
    currentLng: number | null;
    tanker: { registrationNo: string; driverName: string };
  } | null;
  openComplaintsCount: number;
  complaintsByStatus: Record<ComplaintStatus, number>;
  deliveryPoints: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
  }>;
}

export default function AdminDashboardPage() {
  const { data, isLoading, isError } = useQuery<DashboardResponse>({
    queryKey: ["admin-dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/admin/dashboard");
      if (!res.ok) throw new Error("Failed to load dashboard");
      return res.json();
    },
    refetchInterval: 15_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="text-sm text-status-cancelled">
          Could not load area dashboard. Refresh the page or sign in again.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text">
            {data.area.name} Operations
          </h1>
          <p className="text-sm text-text-muted">
            Live tanker dispatch and complaint status for your area.
          </p>
        </div>
        <Link href="/admin/trips/new">
          <Button>Log a trip</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">
              Today&apos;s Trips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono-tabular text-3xl font-semibold text-text">
              {data.todaysTrips.length}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">
              Unresolved Complaints
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between">
            <p className="font-mono-tabular text-3xl font-semibold text-text">
              {data.openComplaintsCount}
            </p>
            <Link
              href="/admin/complaints"
              className="inline-flex min-h-[44px] items-center text-xs font-medium text-accent hover:underline"
            >
              Open inbox
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">
              Next Expected Tanker
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.nextTrip ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-sm font-semibold text-text">
                    {data.nextTrip.tanker.registrationNo}
                  </span>
                  <Badge tone={tripStatusTone(data.nextTrip.status)}>
                    {tripStatusLabel(data.nextTrip.status)}
                  </Badge>
                </div>
                <p className="font-mono-tabular text-xs text-text-muted">
                  ETA {formatTime(data.nextTrip.etaAt)} · {data.nextTrip.volumeLitres.toLocaleString()} L
                </p>
              </div>
            ) : (
              <p className="text-sm text-text-muted">No active or scheduled trip.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Area Mini Map</CardTitle>
          </CardHeader>
          <CardContent>
            <AreaMap
              center={[data.area.centroidLng, data.area.centroidLat]}
              zoom={13.5}
              className="h-72"
              deliveryPoints={data.deliveryPoints}
              tankerPosition={
                data.nextTrip?.currentLat != null &&
                data.nextTrip?.currentLng != null
                  ? {
                      lat: data.nextTrip.currentLat,
                      lng: data.nextTrip.currentLng,
                      label: data.nextTrip.tanker.registrationNo,
                    }
                  : null
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Complaints by Status</CardTitle>
            <Link
              href="/admin/complaints"
              className="inline-flex min-h-[44px] items-center text-xs font-medium text-accent hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center justify-between rounded-[var(--radius-input)] border border-border px-3 py-2">
                <span className="text-text-muted">Open</span>
                <span className="font-mono-tabular font-semibold">
                  {data.complaintsByStatus.OPEN}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-[var(--radius-input)] border border-border px-3 py-2">
                <span className="text-text-muted">Acknowledged</span>
                <span className="font-mono-tabular font-semibold">
                  {data.complaintsByStatus.ACKNOWLEDGED}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-[var(--radius-input)] border border-border px-3 py-2">
                <span className="text-text-muted">In progress</span>
                <span className="font-mono-tabular font-semibold">
                  {data.complaintsByStatus.IN_PROGRESS}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-[var(--radius-input)] border border-border px-3 py-2">
                <span className="text-text-muted">Resolved</span>
                <span className="font-mono-tabular font-semibold">
                  {data.complaintsByStatus.RESOLVED}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                Today&apos;s Scheduled Trips
              </h3>
              {data.todaysTrips.length === 0 ? (
                <p className="text-sm text-text-muted">
                  No tanker scheduled for this area today.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-[var(--radius-input)] border border-border">
                  {data.todaysTrips.map((trip) => (
                    <li
                      key={trip.id}
                      className="flex items-center justify-between px-3 py-2.5 text-sm"
                    >
                      <div>
                        <Link
                          href={`/admin/trips/${trip.id}`}
                          className="inline-flex min-h-[44px] items-center font-mono-tabular font-medium text-accent hover:underline"
                        >
                          {trip.tanker.registrationNo}
                        </Link>
                        <p className="text-xs text-text-muted">
                          {trip.sourceName} · ETA {formatTime(trip.etaAt)}
                        </p>
                      </div>
                      <Badge tone={tripStatusTone(trip.status)}>
                        {tripStatusLabel(trip.status)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
