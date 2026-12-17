"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TripStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaMap } from "@/components/map/area-map";
import { useToast } from "@/components/ui/toast";
import {
  formatDateTime,
  formatTime,
  tripStatusLabel,
  tripStatusTone,
} from "@/lib/format";

interface TripDetailResponse {
  trip: {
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
    currentDeliveryPointId: string | null;
    area: { id: string; name: string; centroidLat: number; centroidLng: number };
    tanker: { registrationNo: string; driverName: string; driverPhone: string };
    stops: Array<{
      id: string;
      deliveryPointId: string;
      stopOrder: number;
      arrivedAt: string | null;
      deliveryPoint: { id: string; name: string; lat: number; lng: number };
    }>;
    events: Array<{
      id: string;
      type: string;
      fromStatus: TripStatus | null;
      toStatus: TripStatus | null;
      note: string | null;
      createdAt: string;
      admin: { adminCode: string; fullName: string };
    }>;
  };
}

function toLocalDateTimeInput(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AdminTripDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data, isLoading, isError } = useQuery<TripDetailResponse>({
    queryKey: ["admin-trip", params.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/trips/${params.id}`);
      if (!res.ok) throw new Error("Failed to load trip");
      return res.json();
    },
  });

  const trip = data?.trip;

  const [status, setStatus] = React.useState<TripStatus>("SCHEDULED");
  const [delayReason, setDelayReason] = React.useState("");
  const [etaLocal, setEtaLocal] = React.useState("");
  const [note, setNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [sharingLocation, setSharingLocation] = React.useState(false);
  const watchIdRef = React.useRef<number | null>(null);
  const lastSentRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (trip) {
      setStatus(trip.status);
      setDelayReason(trip.delayReason ?? "");
      setEtaLocal(toLocalDateTimeInput(trip.etaAt));
    }
  }, [trip]);

  const stopSharing = React.useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharingLocation(false);
  }, []);

  // Automatically stop sharing when trip reaches terminal status
  React.useEffect(() => {
    if (
      trip &&
      (trip.status === "ARRIVED" ||
        trip.status === "COMPLETED" ||
        trip.status === "CANCELLED")
    ) {
      stopSharing();
    }
  }, [trip, stopSharing]);

  React.useEffect(() => {
    return () => {
      stopSharing();
    };
  }, [stopSharing]);

  async function postLocation(lat: number, lng: number) {
    const res = await fetch(`/api/admin/trips/${params.id}/location`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lng }),
    });
    if (res.ok) {
      queryClient.invalidateQueries({ queryKey: ["admin-trip", params.id] });
    }
  }

  function toggleLocationSharing() {
    if (sharingLocation) {
      stopSharing();
      showToast("Live location sharing stopped.", "info");
      return;
    }

    if (!navigator.geolocation) {
      showToast("Geolocation is not supported in this browser. Tap the map to set position.", "error");
      return;
    }

    setSharingLocation(true);
    lastSentRef.current = 0;

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastSentRef.current >= 10_000) {
          lastSentRef.current = now;
          void postLocation(pos.coords.latitude, pos.coords.longitude);
        }
      },
      () => {
        showToast("Could not read GPS location. Tap the map to set position instead.", "error");
        stopSharing();
      },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
    showToast("Sharing live location every 10 seconds.", "success");
  }

  async function handleUpdateTrip(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch(`/api/admin/trips/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        delayReason: delayReason.trim() || null,
        etaAt: etaLocal ? new Date(etaLocal).toISOString() : undefined,
        note: note.trim() || undefined,
      }),
    });
    setSaving(false);

    const body = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(body?.error?.message ?? "Could not update trip.", "error");
      return;
    }
    setNote("");
    showToast("Trip updated.", "success");
    queryClient.invalidateQueries({ queryKey: ["admin-trip", params.id] });
  }

  async function markStopArrived(deliveryPointId: string) {
    const res = await fetch(`/api/admin/trips/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        markStopArrivedId: deliveryPointId,
      }),
    });
    if (!res.ok) {
      showToast("Could not mark stop arrived.", "error");
      return;
    }
    showToast("Stop marked arrived.", "success");
    queryClient.invalidateQueries({ queryKey: ["admin-trip", params.id] });
  }

  if (isLoading) {
    return <Skeleton className="h-96" />;
  }

  if (isError || !trip) {
    return (
      <Card>
        <CardContent className="text-sm text-status-cancelled">
          Trip not found in your area.
        </CardContent>
      </Card>
    );
  }

  const canShareLocation =
    trip.status === "DISPATCHED" || trip.status === "DELAYED";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-mono-tabular text-2xl font-semibold tracking-tight text-text">
              {trip.tanker.registrationNo}
            </h1>
            <Badge tone={tripStatusTone(trip.status)}>
              {tripStatusLabel(trip.status)}
            </Badge>
          </div>
          <p className="text-sm text-text-muted">
            {trip.sourceName} · {trip.volumeLitres.toLocaleString()} L · Driver:{" "}
            {trip.tanker.driverName}
          </p>
        </div>

        <Button
          variant={sharingLocation ? "danger" : "secondary"}
          disabled={!canShareLocation}
          onClick={toggleLocationSharing}
        >
          {sharingLocation ? "Stop sharing location" : "Share live location"}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Update Status &amp; ETA</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateTrip} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="upd-status" className="text-sm font-medium text-text">
                  Status
                </label>
                <Select
                  id="upd-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TripStatus)}
                >
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="DISPATCHED">Dispatched</option>
                  <option value="DELAYED">Delayed</option>
                  <option value="ARRIVED">Arrived</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="upd-eta" className="text-sm font-medium text-text">
                  Estimated Arrival (ETA)
                </label>
                <Input
                  id="upd-eta"
                  type="datetime-local"
                  className="font-mono-tabular"
                  value={etaLocal}
                  onChange={(e) => setEtaLocal(e.target.value)}
                />
              </div>

              {(status === "DELAYED" || status === "CANCELLED") && (
                <div className="space-y-1.5">
                  <label htmlFor="upd-delay" className="text-sm font-medium text-text">
                    Reason
                  </label>
                  <Input
                    id="upd-delay"
                    placeholder="e.g., Road work near Kankanady"
                    value={delayReason}
                    onChange={(e) => setDelayReason(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="upd-note" className="text-sm font-medium text-text">
                  Log Note (optional)
                </label>
                <Input
                  id="upd-note"
                  placeholder="Add note to trip timeline"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save update"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Live Position (Tap Map to Set)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <AreaMap
              center={[
                trip.currentLng ?? trip.area.centroidLng,
                trip.currentLat ?? trip.area.centroidLat,
              ]}
              zoom={14}
              className="h-64"
              deliveryPoints={trip.stops.map((s) => ({
                id: s.deliveryPoint.id,
                name: s.deliveryPoint.name,
                lat: s.deliveryPoint.lat,
                lng: s.deliveryPoint.lng,
                arrived: Boolean(s.arrivedAt),
              }))}
              tankerPosition={
                trip.currentLat != null && trip.currentLng != null
                  ? {
                      lat: trip.currentLat,
                      lng: trip.currentLng,
                      label: trip.tanker.registrationNo,
                    }
                  : null
              }
              onMapClick={
                canShareLocation
                  ? (coords) => {
                      void postLocation(coords.lat, coords.lng);
                      showToast("Tanker position updated from map.", "success");
                    }
                  : undefined
              }
            />
            <p className="font-mono-tabular text-xs text-text-muted">
              {trip.lastLocationAt
                ? `Last position update: ${formatTime(trip.lastLocationAt)}`
                : "No live position recorded yet."}
              {canShareLocation
                ? " Tap anywhere on the map to update position."
                : " Set status to Dispatched to share live location."}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Planned Delivery Stops</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border rounded-[var(--radius-input)] border border-border">
              {trip.stops.map((stop) => (
                <li
                  key={stop.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-text">
                      {stop.stopOrder}. {stop.deliveryPoint.name}
                    </p>
                    <p className="font-mono-tabular text-xs text-text-muted">
                      {stop.arrivedAt
                        ? `Reached at ${formatTime(stop.arrivedAt)}`
                        : "Pending"}
                    </p>
                  </div>
                  {!stop.arrivedAt && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => markStopArrived(stop.deliveryPointId)}
                    >
                      Mark reached
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Trip Event Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {trip.events.map((ev) => (
                <li
                  key={ev.id}
                  className="border-l-2 border-border pl-3 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-text">
                      {ev.toStatus ? tripStatusLabel(ev.toStatus) : ev.type}
                    </span>
                    <span className="font-mono-tabular text-xs text-text-muted">
                      {formatDateTime(ev.createdAt)}
                    </span>
                  </div>
                  {ev.note && (
                    <p className="text-xs text-text-muted">{ev.note}</p>
                  )}
                  <p className="font-mono-tabular text-[11px] text-text-muted">
                    By {ev.admin.fullName} ({ev.admin.adminCode})
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
