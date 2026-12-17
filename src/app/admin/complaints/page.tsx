"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { ComplaintCategory, ComplaintStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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
import {
  complaintCategoryLabel,
  complaintStatusLabel,
  complaintStatusTone,
  formatDateTime,
} from "@/lib/format";

interface ComplaintRow {
  id: string;
  ticketNo: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  contactName: string;
  createdAt: string;
  isOverdue: boolean;
  deliveryPoint: { id: string; name: string } | null;
}

export default function AdminComplaintsInboxPage() {
  const [status, setStatus] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [ticket, setTicket] = React.useState("");

  const { data, isLoading } = useQuery<{
    area: { id: string; name: string; slug: string } | null;
    complaints: ComplaintRow[];
  }>({
    queryKey: ["admin-complaints", status, category, ticket],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (category) params.set("category", category);
      if (ticket.trim()) params.set("ticket", ticket.trim());
      const res = await fetch(`/api/admin/complaints?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load complaints");
      return res.json();
    },
  });

  const areaName = data?.area?.name ?? "Your Area";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-text">
          Complaints Inbox — {areaName}
        </h1>
        <p className="text-sm text-text-muted">
          Showing resident complaints filed for {areaName}. Unresolved complaints older than 14 days are flagged Overdue.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-48 space-y-1">
            <label htmlFor="c-filter-ticket" className="text-xs font-medium text-text">
              Ticket Search
            </label>
            <Input
              id="c-filter-ticket"
              placeholder="WL-2026-"
              className="font-mono-tabular uppercase"
              value={ticket}
              onChange={(e) => setTicket(e.target.value)}
            />
          </div>

          <div className="w-full sm:w-44 space-y-1">
            <label htmlFor="c-filter-status" className="text-xs font-medium text-text">
              Status
            </label>
            <Select
              id="c-filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="ACKNOWLEDGED">Acknowledged</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="REJECTED">Rejected</option>
            </Select>
          </div>

          <div className="w-full sm:w-48 space-y-1">
            <label htmlFor="c-filter-cat" className="text-xs font-medium text-text">
              Category
            </label>
            <Select
              id="c-filter-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              <option value="NO_SUPPLY">No supply</option>
              <option value="INSUFFICIENT_WATER">Insufficient water</option>
              <option value="TANKER_LATE">Tanker late</option>
              <option value="TANKER_NOT_ARRIVED">Tanker not arrived</option>
              <option value="WATER_QUALITY">Water quality</option>
              <option value="OTHER">Other</option>
            </Select>
          </div>

          {(status || category || ticket) && (
            <Button
              variant="outline"
              onClick={() => {
                setStatus("");
                setCategory("");
                setTicket("");
              }}
            >
              Clear
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Complaints ({data?.complaints.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-5 space-y-2">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : !data?.complaints.length ? (
            <p className="p-5 text-sm text-text-muted">
              No complaints in {areaName} match your filters.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Stop</TableHead>
                  <TableHead>Resident</TableHead>
                  <TableHead>Filed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.complaints.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono-tabular font-medium">
                      <div className="flex items-center gap-2">
                        <span>{c.ticketNo}</span>
                        {c.isOverdue && (
                          <Badge tone="cancelled">Overdue</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{complaintCategoryLabel(c.category)}</TableCell>
                    <TableCell className="text-xs text-text-muted">
                      {c.deliveryPoint?.name ?? "Area-wide"}
                    </TableCell>
                    <TableCell>{c.contactName}</TableCell>
                    <TableCell className="font-mono-tabular text-xs text-text-muted">
                      {formatDateTime(c.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge tone={complaintStatusTone(c.status)}>
                        {complaintStatusLabel(c.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/admin/complaints/${c.id}`}
                        className="text-sm font-medium text-accent hover:underline"
                      >
                        Open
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
