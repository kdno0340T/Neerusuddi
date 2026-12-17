"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface InsightsData {
  complaintsPerStop: Array<{ id: string; name: string; count: number }>;
  complaintsPerWeek: Array<{ label: string; count: number }>;
  tripPerformance: {
    onTimeCount: number;
    delayedCount: number;
    cancelledCount: number;
  };
}

export default function AdminInsightsPage() {
  const { data, isLoading, isError } = useQuery<InsightsData>({
    queryKey: ["admin-insights"],
    queryFn: async () => {
      const res = await fetch("/api/admin/insights");
      if (!res.ok) throw new Error("Failed to load insights");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="text-sm text-status-cancelled">
          Could not load area insights.
        </CardContent>
      </Card>
    );
  }

  const maxWeek = Math.max(1, ...data.complaintsPerWeek.map((w) => w.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text">
          Area Insights
        </h1>
        <p className="text-sm text-text-muted">
          Aggregated complaint volume and tanker delivery reliability for your area.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">
              On-time / Completed Trips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono-tabular text-3xl font-semibold text-status-arrived">
              {data.tripPerformance.onTimeCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">
              Delayed Trips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono-tabular text-3xl font-semibold text-status-delayed">
              {data.tripPerformance.delayedCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-text-muted">
              Cancelled Trips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono-tabular text-3xl font-semibold text-status-cancelled">
              {data.tripPerformance.cancelledCount}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Complaints by Delivery Point</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Delivery Point</TableHead>
                  <TableHead>Complaints</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.complaintsPerStop.map((stop) => (
                  <TableRow key={stop.id}>
                    <TableCell className="font-medium">{stop.name}</TableCell>
                    <TableCell className="font-mono-tabular">
                      {stop.count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Complaints per Week (Last 4 Weeks)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.complaintsPerWeek.map((week) => (
              <div key={week.label} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-text">{week.label}</span>
                  <span className="font-mono-tabular font-medium text-text">
                    {week.count}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-[var(--radius-badge)] bg-bg border border-border">
                  <div
                    className="h-full bg-accent transition-all duration-300"
                    style={{
                      width: `${Math.round((week.count / maxWeek) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
