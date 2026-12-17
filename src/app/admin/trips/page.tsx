"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { TripStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, tripStatusLabel, tripStatusTone } from "@/lib/format";

interface TripItem {
  id: string;
  sourceName: string;
  volumeLitres: number;
  scheduledAt: string;
  etaAt: string;
  status: TripStatus;
  tanker: { registrationNo: string; driverName: string };
  stops: Array<{ deliveryPoint: { id: string; name: string } }>;
}

export default function AdminTripsPage() {
  const [status, setStatus] = React.useState<string>("");
  const [date, setDate] = React.useState<string>("");

  const { data, isLoading } = useQuery<{ trips: TripItem[] }>({
    queryKey: ["admin-trips", status, date],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (date) params.set("date", date);
      const res = await fetch(`/api/admin/trips?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load trips");
      return res.json();
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text">
            Tanker Trips
          </h1>
          <p className="text-sm text-text-muted">
            Scheduled, active, and historical tanker trips for your area.
          </p>
        </div>
        <Link href="/admin/trips/new">
          <Button>Log a trip</Button>
        </Link>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-48 space-y-1">
            <label htmlFor="filter-status" className="text-xs font-medium text-text">
              Status
            </label>
            <Select
              id="filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="DISPATCHED">Dispatched</option>
              <option value="DELAYED">Delayed</option>
              <option value="ARRIVED">Arrived</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
          <div className="w-full sm:w-48 space-y-1">
            <label htmlFor="filter-date" className="text-xs font-medium text-text">
              Scheduled Date
            </label>
            <Input
              id="filter-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          {(status || date) && (
            <Button
              variant="outline"
              onClick={() => {
                setStatus("");
                setDate("");
              }}
            >
              Clear filters
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Trips ({data?.trips.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-5 space-y-2">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : !data?.trips.length ? (
            <p className="p-5 text-sm text-text-muted">
              No tanker trips match the selected filters.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanker</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Volume</TableHead>
                  <TableHead>ETA</TableHead>
                  <TableHead>Stops</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Detail</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.trips.map((trip) => (
                  <TableRow key={trip.id}>
                    <TableCell className="font-mono-tabular font-medium">
                      {trip.tanker.registrationNo}
                    </TableCell>
                    <TableCell>{trip.sourceName}</TableCell>
                    <TableCell className="font-mono-tabular">
                      {trip.volumeLitres.toLocaleString()} L
                    </TableCell>
                    <TableCell className="font-mono-tabular text-xs text-text-muted">
                      {formatDateTime(trip.etaAt)}
                    </TableCell>
                    <TableCell className="text-xs text-text-muted">
                      {trip.stops.map((s) => s.deliveryPoint.name).join(", ")}
                    </TableCell>
                    <TableCell>
                      <Badge tone={tripStatusTone(trip.status)}>
                        {tripStatusLabel(trip.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/admin/trips/${trip.id}`}
                        className="text-sm font-medium text-accent hover:underline"
                      >
                        Manage
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
