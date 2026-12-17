"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { tankerSchema } from "@/lib/validation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useToast } from "@/components/ui/toast";

interface Tanker {
  id: string;
  registrationNo: string;
  driverName: string;
  driverPhone: string;
  capacityLitres: number;
  isActive: boolean;
}

type TankerValues = z.input<typeof tankerSchema>;

export default function AdminTankersPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data, isLoading } = useQuery<{ tankers: Tanker[] }>({
    queryKey: ["admin-tankers"],
    queryFn: async () => {
      const res = await fetch("/api/admin/tankers");
      if (!res.ok) throw new Error("Failed to load tankers");
      return res.json();
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TankerValues>({
    resolver: zodResolver(tankerSchema),
    defaultValues: {
      registrationNo: "",
      driverName: "",
      driverPhone: "",
      capacityLitres: 10000,
    },
  });

  async function onSubmit(values: TankerValues) {
    const res = await fetch("/api/admin/tankers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(body?.error?.message ?? "Could not add tanker.", "error");
      return;
    }
    reset();
    showToast(`Tanker ${body.tanker.registrationNo} added.`, "success");
    queryClient.invalidateQueries({ queryKey: ["admin-tankers"] });
  }

  async function toggleActive(tanker: Tanker) {
    const res = await fetch(`/api/admin/tankers/${tanker.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !tanker.isActive }),
    });
    if (!res.ok) {
      showToast("Failed to update tanker status.", "error");
      return;
    }
    showToast(
      tanker.isActive ? "Tanker deactivated." : "Tanker activated.",
      "info"
    );
    queryClient.invalidateQueries({ queryKey: ["admin-tankers"] });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text">
          Area Tankers
        </h1>
        <p className="text-sm text-text-muted">
          Manage water tankers assigned to your area.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Tanker</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            noValidate
          >
            <div className="space-y-1">
              <label htmlFor="reg-no" className="text-xs font-medium text-text">
                Registration No.
              </label>
              <Input
                id="reg-no"
                placeholder="KA-19-G-4120"
                className="font-mono-tabular uppercase"
                error={errors.registrationNo?.message}
                {...register("registrationNo")}
              />
              {errors.registrationNo && (
                <p className="text-xs text-status-cancelled">
                  {errors.registrationNo.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="driver-name" className="text-xs font-medium text-text">
                Driver Name
              </label>
              <Input
                id="driver-name"
                placeholder="Mahesh Gowda"
                error={errors.driverName?.message}
                {...register("driverName")}
              />
              {errors.driverName && (
                <p className="text-xs text-status-cancelled">
                  {errors.driverName.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="driver-phone" className="text-xs font-medium text-text">
                Driver Mobile
              </label>
              <Input
                id="driver-phone"
                placeholder="9845012345"
                className="font-mono-tabular"
                error={errors.driverPhone?.message}
                {...register("driverPhone")}
              />
              {errors.driverPhone && (
                <p className="text-xs text-status-cancelled">
                  {errors.driverPhone.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="capacity" className="text-xs font-medium text-text">
                Capacity (Litres)
              </label>
              <Input
                id="capacity"
                type="number"
                className="font-mono-tabular"
                error={errors.capacityLitres?.message}
                {...register("capacityLitres")}
              />
              {errors.capacityLitres && (
                <p className="text-xs text-status-cancelled">
                  {errors.capacityLitres.message}
                </p>
              )}
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Add tanker"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Registered Tankers</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-5 space-y-2">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : !data?.tankers.length ? (
            <p className="p-5 text-sm text-text-muted">
              No tankers registered for this area.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Registration</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.tankers.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-mono-tabular font-medium">
                      {t.registrationNo}
                    </TableCell>
                    <TableCell>{t.driverName}</TableCell>
                    <TableCell className="font-mono-tabular text-xs text-text-muted">
                      {t.driverPhone}
                    </TableCell>
                    <TableCell className="font-mono-tabular">
                      {t.capacityLitres.toLocaleString()} L
                    </TableCell>
                    <TableCell>
                      <Badge tone={t.isActive ? "arrived" : "neutral"}>
                        {t.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleActive(t)}
                      >
                        {t.isActive ? "Deactivate" : "Activate"}
                      </Button>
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
