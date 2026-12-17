"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createComplaintSchema } from "@/lib/validation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { AreaMap } from "@/components/map/area-map";

interface AreaOption {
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
}

type ComplaintFormValues = z.input<typeof createComplaintSchema>;

export function ComplaintForm({
  areas,
  prefillSlug,
}: {
  areas: AreaOption[];
  prefillSlug: string;
}) {
  const initialArea =
    areas.find((a) => a.slug === prefillSlug) ?? areas[0] ?? null;

  const [pinnedCoords, setPinnedCoords] = React.useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [ticketNo, setTicketNo] = React.useState<string | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ComplaintFormValues>({
    resolver: zodResolver(createComplaintSchema),
    defaultValues: {
      areaId: initialArea?.id ?? "",
      deliveryPointId: "",
      category: "NO_SUPPLY",
      description: "",
      contactName: "",
      contactPhone: "",
    },
  });

  const selectedAreaId = watch("areaId");
  const currentArea =
    areas.find((a) => a.id === selectedAreaId) ?? initialArea;

  React.useEffect(() => {
    setValue("deliveryPointId", "");
    setPinnedCoords(null);
  }, [selectedAreaId, setValue]);

  async function onSubmit(values: ComplaintFormValues) {
    setServerError(null);
    const res = await fetch("/api/public/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        deliveryPointId: values.deliveryPointId || null,
        lat: pinnedCoords?.lat ?? null,
        lng: pinnedCoords?.lng ?? null,
      }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setServerError(data?.error?.message ?? "Could not submit complaint.");
      return;
    }

    setTicketNo(data.complaint.ticketNo);
  }

  if (ticketNo) {
    return (
      <div className="mx-auto max-w-lg px-4 py-8 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle>Complaint Received</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-text">
              Complaint received. Ticket{" "}
              <span className="font-mono-tabular font-semibold text-accent">
                {ticketNo}
              </span>
            </p>
            <p className="text-xs text-text-muted">
              Save this ticket number along with your mobile number to check
              updates from your area administrator.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href={`/complaints/track?ticket=${encodeURIComponent(ticketNo)}`}>
                <Button>Track complaint</Button>
              </Link>
              <Link href={currentArea ? `/area/${currentArea.slug}` : "/"}>
                <Button variant="outline">Back to area</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-text">
          File a Water Supply Complaint
        </h1>
        <p className="text-sm text-text-muted">
          Reports are routed directly to the administrator for the selected area.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Complaint Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="c-area" className="text-sm font-medium text-text">
                  Area
                </label>
                <Select
                  id="c-area"
                  error={errors.areaId?.message}
                  {...register("areaId")}
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="c-stop" className="text-sm font-medium text-text">
                  Nearest Delivery Point (optional)
                </label>
                <Select id="c-stop" {...register("deliveryPointId")}>
                  <option value="">Not specific to a stop</option>
                  {(currentArea?.deliveryPoints ?? []).map((dp) => (
                    <option key={dp.id} value={dp.id}>
                      {dp.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="c-category" className="text-sm font-medium text-text">
                Category
              </label>
              <Select id="c-category" {...register("category")}>
                <option value="NO_SUPPLY">No supply</option>
                <option value="INSUFFICIENT_WATER">Insufficient water</option>
                <option value="TANKER_LATE">Tanker late</option>
                <option value="TANKER_NOT_ARRIVED">Tanker not arrived</option>
                <option value="WATER_QUALITY">Water quality</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="c-desc" className="text-sm font-medium text-text">
                Description
              </label>
              <textarea
                id="c-desc"
                rows={4}
                placeholder="Describe the issue and landmark"
                className="w-full rounded-[var(--radius-input)] border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
                {...register("description")}
              />
              {errors.description && (
                <p className="text-xs text-status-cancelled">
                  {errors.description.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="c-name" className="text-sm font-medium text-text">
                  Your Name
                </label>
                <Input
                  id="c-name"
                  placeholder="Ananya Pai"
                  error={errors.contactName?.message}
                  {...register("contactName")}
                />
                {errors.contactName && (
                  <p className="text-xs text-status-cancelled">
                    {errors.contactName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="c-phone" className="text-sm font-medium text-text">
                  Mobile Number
                </label>
                <Input
                  id="c-phone"
                  type="tel"
                  placeholder="9845012345"
                  className="font-mono-tabular"
                  error={errors.contactPhone?.message}
                  {...register("contactPhone")}
                />
                {errors.contactPhone && (
                  <p className="text-xs text-status-cancelled">
                    {errors.contactPhone.message}
                  </p>
                )}
              </div>
            </div>

            {currentArea && (
              <div className="space-y-2">
                <span className="block text-sm font-medium text-text">
                  Location Pin (optional — tap map to mark spot)
                </span>
                <AreaMap
                  center={[currentArea.centroidLng, currentArea.centroidLat]}
                  zoom={13.5}
                  className="h-56"
                  deliveryPoints={currentArea.deliveryPoints}
                  pinnedPoint={pinnedCoords}
                  onMapClick={(c) => setPinnedCoords(c)}
                />
                {pinnedCoords && (
                  <p className="font-mono-tabular text-xs text-text-muted">
                    Pinned: {pinnedCoords.lat.toFixed(5)}, {pinnedCoords.lng.toFixed(5)}
                  </p>
                )}
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="rounded-[var(--radius-input)] border border-status-cancelled/30 bg-status-cancelled-bg px-3 py-2 text-sm text-status-cancelled"
              >
                {serverError}
              </div>
            )}

            <Button type="submit" variant="terracotta" disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Submit complaint"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
