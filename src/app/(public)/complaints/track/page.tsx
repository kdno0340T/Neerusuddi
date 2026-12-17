"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import type { ComplaintCategory, ComplaintStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  complaintCategoryLabel,
  complaintStatusLabel,
  complaintStatusTone,
  formatDateTime,
} from "@/lib/format";

interface TrackedComplaint {
  ticketNo: string;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  area: { name: string; slug: string };
  deliveryPoint: { name: string } | null;
  events: Array<{
    id: string;
    type: string;
    fromStatus: ComplaintStatus | null;
    toStatus: ComplaintStatus | null;
    publicNote: string | null;
    createdAt: string;
  }>;
}

export default function TrackComplaintPage() {
  return (
    <React.Suspense fallback={<div className="mx-auto max-w-2xl text-sm text-text-muted">Loading...</div>}>
      <TrackComplaintContent />
    </React.Suspense>
  );
}

function TrackComplaintContent() {
  const searchParams = useSearchParams();
  const [ticketNo, setTicketNo] = React.useState(
    searchParams.get("ticket") ?? ""
  );
  const [contactPhone, setContactPhone] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<TrackedComplaint | null>(null);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);

    const params = new URLSearchParams({
      ticketNo: ticketNo.trim().toUpperCase(),
      contactPhone: contactPhone.trim(),
    });
    const res = await fetch(`/api/public/complaints/track?${params.toString()}`);
    setLoading(false);

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setError(
        data?.error?.message ??
          "Could not find a complaint matching that ticket and mobile number."
      );
      return;
    }

    setResult(data.complaint);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-text">
          Track a Complaint
        </h1>
        <p className="text-sm text-text-muted">
          Enter your ticket number and the mobile number used when filing.
        </p>
      </div>

      <Card>
        <CardContent>
          <form onSubmit={handleLookup} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="t-ticket" className="text-xs font-medium text-text">
                Ticket Number
              </label>
              <Input
                id="t-ticket"
                placeholder="WL-2026-000001"
                className="font-mono-tabular uppercase"
                value={ticketNo}
                onChange={(e) => setTicketNo(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="t-phone" className="text-xs font-medium text-text">
                Mobile Number
              </label>
              <Input
                id="t-phone"
                type="tel"
                placeholder="9845012345"
                className="font-mono-tabular"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                required
              />
            </div>

            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Checking..." : "Check status"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-status-cancelled/30 bg-status-cancelled-bg px-4 py-3 text-sm text-status-cancelled"
        >
          {error}
        </div>
      )}

      {result && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="font-mono-tabular">
                {result.ticketNo}
              </CardTitle>
              <p className="text-xs text-text-muted">
                {result.area.name}
                {result.deliveryPoint ? ` · ${result.deliveryPoint.name}` : ""} ·{" "}
                {complaintCategoryLabel(result.category)}
              </p>
            </div>
            <Badge tone={complaintStatusTone(result.status)}>
              {complaintStatusLabel(result.status)}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-text">{result.description}</p>

            {result.resolutionNote && (
              <div className="rounded-[var(--radius-input)] border border-status-arrived/30 bg-status-arrived-bg px-3 py-2 text-sm text-status-arrived">
                Resolution note: {result.resolutionNote}
              </div>
            )}

            <div>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-muted">
                Status Timeline
              </h2>
              <ul className="space-y-3">
                {result.events.map((ev) => (
                  <li key={ev.id} className="border-l-2 border-border pl-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-text">
                        {ev.toStatus ? complaintStatusLabel(ev.toStatus) : ev.type}
                      </span>
                      <span className="font-mono-tabular text-xs text-text-muted">
                        {formatDateTime(ev.createdAt)}
                      </span>
                    </div>
                    {ev.publicNote && (
                      <p className="text-xs text-text-muted">{ev.publicNote}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
