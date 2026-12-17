"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  createAreaAdminSchema,
  createAreaSchema,
} from "@/lib/validation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

interface AreaRow {
  id: string;
  name: string;
  slug: string;
  city: string;
  district: string;
  state: string;
  centroidLat: number;
  centroidLng: number;
  _count: {
    admins: number;
    tankers: number;
    deliveryPoints: number;
  };
}

interface AdminRow {
  id: string;
  adminCode: string;
  fullName: string;
  phone: string;
  role: "AREA_ADMIN" | "SUPER_ADMIN";
  areaId: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  area: { id: string; name: string; slug: string } | null;
}

type AreaFormValues = z.input<typeof createAreaSchema>;
type AdminFormValues = z.input<typeof createAreaAdminSchema>;

export function SuperAdminClient({
  initialAreas,
  initialAdmins,
}: {
  initialAreas: AreaRow[];
  initialAdmins: AdminRow[];
}) {
  const { showToast } = useToast();
  const [areas, setAreas] = React.useState<AreaRow[]>(initialAreas);
  const [admins, setAdmins] = React.useState<AdminRow[]>(initialAdmins);
  const [resetTargetId, setResetTargetId] = React.useState<string | null>(null);
  const [resetPassword, setResetPassword] = React.useState("");
  const [resetBusy, setResetBusy] = React.useState(false);

  const areaForm = useForm<AreaFormValues>({
    resolver: zodResolver(createAreaSchema),
    defaultValues: {
      name: "",
      slug: "",
      city: "Mangaluru",
      district: "Dakshina Kannada",
      state: "Karnataka",
      centroidLat: 12.88,
      centroidLng: 74.85,
    },
  });

  const adminForm = useForm<AdminFormValues>({
    resolver: zodResolver(createAreaAdminSchema),
    defaultValues: {
      adminCode: "",
      fullName: "",
      phone: "",
      areaId: initialAreas[0]?.id ?? "",
      temporaryPassword: "",
    },
  });

  async function refreshData() {
    const [areasRes, adminsRes] = await Promise.all([
      fetch("/api/super/areas"),
      fetch("/api/super/admins"),
    ]);
    if (areasRes.ok) {
      const data = await areasRes.json();
      setAreas(data.areas);
    }
    if (adminsRes.ok) {
      const data = await adminsRes.json();
      setAdmins(data.admins);
    }
  }

  async function handleCreateArea(values: AreaFormValues) {
    const res = await fetch("/api/super/areas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(data?.error?.message ?? "Failed to create area.", "error");
      return;
    }
    areaForm.reset();
    showToast(`Area ${data.area.name} created.`, "success");
    await refreshData();
  }

  async function handleCreateAdmin(values: AdminFormValues) {
    const res = await fetch("/api/super/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(data?.error?.message ?? "Failed to create admin.", "error");
      return;
    }
    adminForm.reset({
      adminCode: "",
      fullName: "",
      phone: "",
      areaId: areas[0]?.id ?? "",
      temporaryPassword: "",
    });
    showToast(`Admin ${data.admin.adminCode} created.`, "success");
    await refreshData();
  }

  async function handleToggleActive(adm: AdminRow) {
    const res = await fetch(`/api/super/admins/${adm.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !adm.isActive }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(data?.error?.message ?? "Failed to update admin status.", "error");
      return;
    }
    showToast(
      adm.isActive ? `${adm.adminCode} deactivated.` : `${adm.adminCode} activated.`,
      "info"
    );
    await refreshData();
  }

  async function handleResetPassword(adminId: string) {
    if (resetPassword.length < 8) {
      showToast("Temporary password must be at least 8 characters.", "error");
      return;
    }
    setResetBusy(true);
    const res = await fetch(`/api/super/admins/${adminId}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ temporaryPassword: resetPassword }),
    });
    setResetBusy(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      showToast(data?.error?.message ?? "Password reset failed.", "error");
      return;
    }

    setResetTargetId(null);
    setResetPassword("");
    showToast("Temporary password set. Admin must change it on next login.", "success");
    await refreshData();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text">
          Super Administrator Control
        </h1>
        <p className="text-sm text-text-muted">
          Create service areas, provision area administrators, and issue temporary password resets.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Create Area</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={areaForm.handleSubmit(handleCreateArea)}
              className="space-y-3"
              noValidate
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="area-name" className="text-xs font-medium text-text">
                    Area Name
                  </label>
                  <Input
                    id="area-name"
                    placeholder="Derebail"
                    error={areaForm.formState.errors.name?.message}
                    {...areaForm.register("name")}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="area-slug" className="text-xs font-medium text-text">
                    URL Slug
                  </label>
                  <Input
                    id="area-slug"
                    placeholder="derebail"
                    className="font-mono-tabular"
                    error={areaForm.formState.errors.slug?.message}
                    {...areaForm.register("slug")}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="area-lat" className="text-xs font-medium text-text">
                    Centroid Latitude
                  </label>
                  <Input
                    id="area-lat"
                    type="number"
                    step="0.000001"
                    className="font-mono-tabular"
                    {...areaForm.register("centroidLat")}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="area-lng" className="text-xs font-medium text-text">
                    Centroid Longitude
                  </label>
                  <Input
                    id="area-lng"
                    type="number"
                    step="0.000001"
                    className="font-mono-tabular"
                    {...areaForm.register("centroidLng")}
                  />
                </div>
              </div>

              <Button type="submit" disabled={areaForm.formState.isSubmitting}>
                {areaForm.formState.isSubmitting ? "Creating..." : "Create area"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Create Area Administrator</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={adminForm.handleSubmit(handleCreateAdmin)}
              className="space-y-3"
              noValidate
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="admin-code" className="text-xs font-medium text-text">
                    Admin ID
                  </label>
                  <Input
                    id="admin-code"
                    placeholder="MNG-DRB-01"
                    className="font-mono-tabular uppercase"
                    error={adminForm.formState.errors.adminCode?.message}
                    {...adminForm.register("adminCode")}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="admin-area" className="text-xs font-medium text-text">
                    Assigned Area
                  </label>
                  <Select
                    id="admin-area"
                    error={adminForm.formState.errors.areaId?.message}
                    {...adminForm.register("areaId")}
                  >
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="admin-name" className="text-xs font-medium text-text">
                    Full Name
                  </label>
                  <Input
                    id="admin-name"
                    placeholder="Kiran Kumar"
                    error={adminForm.formState.errors.fullName?.message}
                    {...adminForm.register("fullName")}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="admin-phone" className="text-xs font-medium text-text">
                    Mobile Phone
                  </label>
                  <Input
                    id="admin-phone"
                    placeholder="9845012345"
                    className="font-mono-tabular"
                    error={adminForm.formState.errors.phone?.message}
                    {...adminForm.register("phone")}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="admin-temp-pw" className="text-xs font-medium text-text">
                  Temporary Password
                </label>
                <Input
                  id="admin-temp-pw"
                  type="password"
                  error={adminForm.formState.errors.temporaryPassword?.message}
                  {...adminForm.register("temporaryPassword")}
                />
              </div>

              <Button type="submit" disabled={adminForm.formState.isSubmitting}>
                {adminForm.formState.isSubmitting ? "Creating..." : "Create administrator"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Areas ({areas.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Area</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Coordinates</TableHead>
                <TableHead>Admins</TableHead>
                <TableHead>Tankers</TableHead>
                <TableHead>Stops</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {areas.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.name}</TableCell>
                  <TableCell className="font-mono-tabular text-xs text-text-muted">
                    {a.slug}
                  </TableCell>
                  <TableCell className="font-mono-tabular text-xs text-text-muted">
                    {a.centroidLat.toFixed(4)}, {a.centroidLng.toFixed(4)}
                  </TableCell>
                  <TableCell className="font-mono-tabular">{a._count.admins}</TableCell>
                  <TableCell className="font-mono-tabular">{a._count.tankers}</TableCell>
                  <TableCell className="font-mono-tabular">{a._count.deliveryPoints}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Administrators ({admins.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Admin ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Area</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {admins.map((adm) => (
                <TableRow key={adm.id}>
                  <TableCell className="font-mono-tabular font-medium">
                    {adm.adminCode}
                  </TableCell>
                  <TableCell>{adm.fullName}</TableCell>
                  <TableCell>
                    <Badge tone={adm.role === "SUPER_ADMIN" ? "dispatched" : "neutral"}>
                      {adm.role === "SUPER_ADMIN" ? "Super Admin" : "Area Admin"}
                    </Badge>
                  </TableCell>
                  <TableCell>{adm.area?.name ?? "All areas"}</TableCell>
                  <TableCell>
                    {!adm.isActive ? (
                      <Badge tone="cancelled">Inactive</Badge>
                    ) : adm.mustChangePassword ? (
                      <Badge tone="delayed">Password reset pending</Badge>
                    ) : (
                      <Badge tone="arrived">Active</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {resetTargetId === adm.id ? (
                      <div className="flex items-center gap-2">
                        <Input
                          type="password"
                          placeholder="Temp password"
                          value={resetPassword}
                          onChange={(e) => setResetPassword(e.target.value)}
                          className="w-40"
                        />
                        <Button
                          size="sm"
                          disabled={resetBusy}
                          onClick={() => handleResetPassword(adm.id)}
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setResetTargetId(null);
                            setResetPassword("");
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setResetTargetId(adm.id);
                            setResetPassword("");
                          }}
                        >
                          Reset password
                        </Button>
                        {adm.role !== "SUPER_ADMIN" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleActive(adm)}
                          >
                            {adm.isActive ? "Deactivate" : "Activate"}
                          </Button>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
