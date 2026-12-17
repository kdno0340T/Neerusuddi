"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";

interface Tanker {
  id: string;
  registrationNo: string;
  driverName: string;
  capacityLitres: number;
  isActive: boolean;
}

interface DeliveryPoint {
  id: string;
  name: string;
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function NewTripPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const tankersQuery = useQuery<{ tankers: Tanker[] }>({
    queryKey: ["admin-tankers"],
    queryFn: async () => {
      const res = await fetch("/api/admin/tankers");
      if (!res.ok) throw new Error("Failed to load tankers");
      return res.json();
    },
  });

  const stopsQuery = useQuery<{ deliveryPoints: DeliveryPoint[] }>({
    queryKey: ["admin-delivery-points"],
    queryFn: async () => {
      const res = await fetch("/api/admin/delivery-points");
      if (!res.ok) throw new Error("Failed to load delivery points");
      return res.json();
    },
  });

  const activeTankers = React.useMemo(
    () => (tankersQuery.data?.tankers ?? []).filter((t) => t.isActive),
    [tankersQuery.data]
  );

  const [tankerId, setTankerId] = React.useState("");
  const [sourceName, setSourceName] = React.useState("Thumbe Vented Dam");
  const [volumeLitres, setVolumeLitres] = React.useState(10000);
  const [scheduledAt, setScheduledAt] = React.useState(() =>
    toLocalDateTimeInput(new Date())
  );
  const [etaAt, setEtaAt] = React.useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 45 * 60 * 1000))
  );
  const [selectedStopIds, setSelectedStopIds] = React.useState<string[]>([]);
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!tankerId && activeTankers[0]) {
      setTankerId(activeTankers[0].id);
      setVolumeLitres(activeTankers[0].capacityLitres);
    }
  }, [activeTankers, tankerId]);

  React.useEffect(() => {
    const stops = stopsQuery.data?.deliveryPoints ?? [];
    if (selectedStopIds.length === 0 && stops.length > 0) {
      setSelectedStopIds(stops.map((s) => s.id));
    }
  }, [stopsQuery.data, selectedStopIds.length]);

  const selectedTanker = activeTankers.find((t) => t.id === tankerId);

  function toggleStop(id: string) {
    setSelectedStopIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function moveStop(id: string, dir: -1 | 1) {
    setSelectedStopIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx === -1) return prev;
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item!);
      return copy;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!tankerId) {
      setError("Select an active tanker.");
      return;
    }
    if (selectedTanker && volumeLitres > selectedTanker.capacityLitres) {
      setError(
        `Volume cannot exceed tanker capacity (${selectedTanker.capacityLitres} L).`
      );
      return;
    }
    if (new Date(etaAt) < new Date(scheduledAt)) {
      setError("Estimated arrival time cannot be earlier than the scheduled time.");
      return;
    }
    if (selectedStopIds.length === 0) {
      setError("Select at least one delivery point.");
      return;
    }

    setSubmitting(true);
    const res = await fetch("/api/admin/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tankerId,
        sourceName,
        volumeLitres: Number(volumeLitres),
        scheduledAt: new Date(scheduledAt).toISOString(),
        etaAt: new Date(etaAt).toISOString(),
        deliveryPointIds: selectedStopIds,
        notes: notes.trim() || undefined,
      }),
    });
    setSubmitting(false);

    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setError(body?.error?.message ?? "Could not log trip.");
      return;
    }

    showToast("Trip logged.", "success");
    router.push(`/admin/trips/${body.trip.id}`);
  }

  if (tankersQuery.isLoading || stopsQuery.isLoading) {
    return <Skeleton className="h-96" />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text">
          Log a Tanker Trip
        </h1>
        <p className="text-sm text-text-muted">
          Schedule a water tanker dispatch for your area.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Trip Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="trip-tanker" className="text-sm font-medium text-text">
                  Tanker
                </label>
                <Link
                  href="/admin/tankers"
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Manage tankers
                </Link>
              </div>
              <Select
                id="trip-tanker"
                value={tankerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setTankerId(id);
                  const t = activeTankers.find((x) => x.id === id);
                  if (t) setVolumeLitres(t.capacityLitres);
                }}
              >
                {activeTankers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.registrationNo} — {t.driverName} ({t.capacityLitres.toLocaleString()} L)
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="trip-source" className="text-sm font-medium text-text">
                  Water Source
                </label>
                <Input
                  id="trip-source"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="trip-volume" className="text-sm font-medium text-text">
                  Volume (Litres)
                </label>
                <Input
                  id="trip-volume"
                  type="number"
                  min={500}
                  max={selectedTanker?.capacityLitres ?? 50000}
                  className="font-mono-tabular"
                  value={volumeLitres}
                  onChange={(e) => setVolumeLitres(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="trip-scheduled" className="text-sm font-medium text-text">
                  Scheduled Time
                </label>
                <Input
                  id="trip-scheduled"
                  type="datetime-local"
                  className="font-mono-tabular"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="trip-eta" className="text-sm font-medium text-text">
                  Estimated Arrival (ETA)
                </label>
                <Input
                  id="trip-eta"
                  type="datetime-local"
                  className="font-mono-tabular"
                  value={etaAt}
                  onChange={(e) => setEtaAt(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-text">
                Planned Stops (in order)
              </span>
              <div className="space-y-2 rounded-[var(--radius-input)] border border-border p-3">
                {selectedStopIds.map((stopId, idx) => {
                  const dp = (stopsQuery.data?.deliveryPoints ?? []).find(
                    (s) => s.id === stopId
                  );
                  if (!dp) return null;
                  return (
                    <div
                      key={dp.id}
                      className="flex items-center justify-between gap-2 rounded-[8px] bg-bg px-2.5 py-1.5"
                    >
                      <label className="flex min-h-[36px] flex-1 items-center gap-2.5 text-sm text-text cursor-pointer">
                        <input
                          type="checkbox"
                          checked
                          onChange={() => toggleStop(dp.id)}
                          className="h-4 w-4 accent-[#1B7F7A]"
                        />
                        <span className="font-mono-tabular text-xs font-semibold text-accent">
                          {idx + 1}.
                        </span>
                        <span>{dp.name}</span>
                      </label>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={idx === 0}
                          onClick={() => moveStop(dp.id, -1)}
                          aria-label={`Move ${dp.name} up`}
                        >
                          Up
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={idx === selectedStopIds.length - 1}
                          onClick={() => moveStop(dp.id, 1)}
                          aria-label={`Move ${dp.name} down`}
                        >
                          Down
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {(stopsQuery.data?.deliveryPoints ?? [])
                  .filter((dp) => !selectedStopIds.includes(dp.id))
                  .map((dp) => (
                    <label
                      key={dp.id}
                      className="flex min-h-[36px] items-center gap-2.5 px-2.5 text-sm text-text-muted cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={false}
                        onChange={() => toggleStop(dp.id)}
                        className="h-4 w-4 accent-[#1B7F7A]"
                      />
                      <span>{dp.name}</span>
                    </label>
                  ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="trip-notes" className="text-sm font-medium text-text">
                Notes (optional)
              </label>
              <Input
                id="trip-notes"
                placeholder="Any route instructions"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[var(--radius-input)] border border-status-cancelled/30 bg-status-cancelled-bg px-3 py-2 text-sm text-status-cancelled"
              >
                {error}
              </div>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Logging trip..." : "Log trip"}
              </Button>
              <Link href="/admin/trips">
                <Button variant="outline">Cancel</Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
