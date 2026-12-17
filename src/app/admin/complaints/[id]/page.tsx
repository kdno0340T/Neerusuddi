"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ComplaintCategory, ComplaintStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  complaintCategoryLabel,
  complaintStatusLabel,
  complaintStatusTone,
  formatDateTime,
} from "@/lib/format";

interface ComplaintDetailResponse {
  complaint: {
    id: string;
    ticketNo: string;
    category: ComplaintCategory;
    description: string;
    contactName: string;
    contactPhone: string;
    status: ComplaintStatus;
    resolutionNote: string | null;
    createdAt: string;
    area: { id: string; name: string };
    deliveryPoint: { id: string; name: string } | null;
    events: Array<{
      id: string;
      type: string;
      fromStatus: ComplaintStatus | null;
      toStatus: ComplaintStatus | null;
      publicNote: string | null;
      internalNote: string | null;
      createdAt: string;
      admin: { adminCode: string; fullName: string } | null;
    }>;
  };
}

export default function AdminComplaintDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data, isLoading, isError } = useQuery<ComplaintDetailResponse>({
    queryKey: ["admin-complaint", params.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/complaints/${params.id}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
  });

  const complaint = data?.complaint;
  const [nextStatus, setNextStatus] = React.useState<ComplaintStatus>("ACKNOWLEDGED");
  const [publicNote, setPublicNote] = React.useState("");
  const [internalNote, setInternalNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (complaint) {
      if (complaint.status === "OPEN") setNextStatus("ACKNOWLEDGED");
      else if (complaint.status === "ACKNOWLEDGED") setNextStatus("IN_PROGRESS");
      else if (complaint.status === "IN_PROGRESS") setNextStatus("RESOLVED");
      else setNextStatus(complaint.status);
    }
  }, [complaint]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!publicNote.trim()) {
      showToast("Enter a public note visible to the resident.", "error");
      return;
    }

    setSubmitting(true);
    const res = await fetch(`/api/admin/complaints/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        publicNote: publicNote.trim(),
        internalNote: internalNote.trim() || undefined,
      }),
    });
    setSubmitting(false);

    const body = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(body?.error?.message ?? "Could not update complaint.", "error");
      return;
    }

    setPublicNote("");
    setInternalNote("");
    showToast("Complaint updated.", "success");
    queryClient.invalidateQueries({ queryKey: ["admin-complaint", params.id] });
    queryClient.invalidateQueries({ queryKey: ["admin-complaints-count"] });
  }

  if (isLoading) return <Skeleton className="h-96" />;

  if (isError || !complaint) {
    return (
      <Card>
        <CardContent className="text-sm text-status-cancelled">
          Complaint not found in your area.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-mono-tabular text-2xl font-semibold tracking-tight text-text">
              {complaint.ticketNo}
            </h1>
            <Badge tone={complaintStatusTone(complaint.status)}>
              {complaintStatusLabel(complaint.status)}
            </Badge>
          </div>
          <p className="text-sm text-text-muted">
            {complaintCategoryLabel(complaint.category)} ·{" "}
            {complaint.deliveryPoint?.name ?? complaint.area.name} · Filed{" "}
            {formatDateTime(complaint.createdAt)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Resident Report &amp; Action</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-[var(--radius-input)] border border-border bg-bg p-3 text-sm space-y-1">
              <p className="text-text">{complaint.description}</p>
              <p className="font-mono-tabular text-xs text-text-muted">
                {complaint.contactName} · {complaint.contactPhone}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="c-upd-status" className="text-sm font-medium text-text">
                  Update Status
                </label>
                <Select
                  id="c-upd-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                >
                  <option value="ACKNOWLEDGED">Acknowledge</option>
                  <option value="IN_PROGRESS">Set in progress</option>
                  <option value="RESOLVED">Resolve</option>
                  <option value="REJECTED">Reject</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="c-public-note" className="text-sm font-medium text-text">
                  Public Note (visible to resident)
                </label>
                <textarea
                  id="c-public-note"
                  rows={3}
                  placeholder="Describe action taken or reason"
                  className="w-full rounded-[var(--radius-input)] border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
                  value={publicNote}
                  onChange={(e) => setPublicNote(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="c-internal-note" className="text-sm font-medium text-text">
                  Internal Note (admin only, optional)
                </label>
                <textarea
                  id="c-internal-note"
                  rows={2}
                  placeholder="Internal dispatch or follow-up note"
                  className="w-full rounded-[var(--radius-input)] border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Update complaint"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Complaint Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {complaint.events.map((ev) => (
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
                    <p className="text-xs text-text">{ev.publicNote}</p>
                  )}
                  {ev.internalNote && (
                    <p className="text-xs text-text-muted">
                      Internal: {ev.internalNote}
                    </p>
                  )}
                  {ev.admin && (
                    <p className="font-mono-tabular text-[11px] text-text-muted">
                      By {ev.admin.fullName} ({ev.admin.adminCode})
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
