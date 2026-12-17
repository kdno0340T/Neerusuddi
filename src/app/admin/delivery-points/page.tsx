"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaMap } from "@/components/map/area-map";
import { useToast } from "@/components/ui/toast";

interface DeliveryPointsResponse {
  area: {
    id: string;
    name: string;
    centroidLat: number;
    centroidLng: number;
  };
  deliveryPoints: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
  }>;
}

export default function AdminDeliveryPointsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [name, setName] = React.useState("");
  const [coords, setCoords] = React.useState<{ lat: number; lng: number } | null>(null);
  const [saving, setSaving] = React.useState(false);

  const { data, isLoading } = useQuery<DeliveryPointsResponse>({
    queryKey: ["admin-delivery-points"],
    queryFn: async () => {
      const res = await fetch("/api/admin/delivery-points");
      if (!res.ok) throw new Error("Failed to load delivery points");
      return res.json();
    },
  });

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !coords) {
      showToast("Tap the map to set a location and enter a stop name.", "error");
      return;
    }

    setSaving(true);
    const res = await fetch("/api/admin/delivery-points", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        lat: coords.lat,
        lng: coords.lng,
      }),
    });
    setSaving(false);

    const body = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(body?.error?.message ?? "Could not save delivery point.", "error");
      return;
    }

    setName("");
    setCoords(null);
    showToast("Delivery point added.", "success");
    queryClient.invalidateQueries({ queryKey: ["admin-delivery-points"] });
  }

  async function handleRemove(id: string) {
    const res = await fetch(`/api/admin/delivery-points/${id}`, {
      method: "DELETE",
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(body?.error?.message ?? "Could not remove delivery point.", "error");
      return;
    }
    showToast("Delivery point removed.", "info");
    queryClient.invalidateQueries({ queryKey: ["admin-delivery-points"] });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text">
          Delivery Points
        </h1>
        <p className="text-sm text-text-muted">
          Tap anywhere on the map to place a tanker halt point and name it.
        </p>
      </div>

      {isLoading || !data ? (
        <Skeleton className="h-80" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Add Stop on Map</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <AreaMap
                center={[data.area.centroidLng, data.area.centroidLat]}
                zoom={14}
                className="h-72"
                deliveryPoints={data.deliveryPoints}
                pinnedPoint={coords}
                onMapClick={(c) => setCoords(c)}
              />

              <form onSubmit={handleSave} className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="stop-name" className="text-xs font-medium text-text">
                    Stop Name
                  </label>
                  <Input
                    id="stop-name"
                    placeholder="e.g., Kadri Tollgate Junction"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <p className="font-mono-tabular text-xs text-text-muted">
                  {coords
                    ? `Selected: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
                    : "Tap on the map above to select coordinates."}
                </p>
                <Button type="submit" disabled={saving || !coords}>
                  {saving ? "Saving..." : "Save delivery point"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                Saved Stops ({data.deliveryPoints.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.deliveryPoints.length === 0 ? (
                <p className="text-sm text-text-muted">
                  No delivery points configured for this area.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-[var(--radius-input)] border border-border">
                  {data.deliveryPoints.map((dp) => (
                    <li
                      key={dp.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-medium text-text">{dp.name}</p>
                        <p className="font-mono-tabular text-xs text-text-muted">
                          {dp.lat.toFixed(5)}, {dp.lng.toFixed(5)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRemove(dp.id)}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
