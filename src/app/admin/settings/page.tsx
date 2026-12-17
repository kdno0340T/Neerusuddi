"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { changePasswordSchema } from "@/lib/validation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type ChangePasswordValues = z.input<typeof changePasswordSchema>;

export default function AdminSettingsPage() {
  return (
    <React.Suspense fallback={<div className="mx-auto max-w-lg text-sm text-text-muted">Loading...</div>}>
      <AdminSettingsContent />
    </React.Suspense>
  );
}

function AdminSettingsContent() {
  const searchParams = useSearchParams();
  const { data: session, update } = useSession();
  const { showToast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const forced =
    searchParams.get("forcePasswordChange") === "1" ||
    session?.user?.mustChangePassword;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  async function onSubmit(values: ChangePasswordValues) {
    setServerError(null);
    const res = await fetch("/api/admin/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setServerError(data?.error?.message ?? "Could not update password.");
      return;
    }

    await update({ mustChangePassword: false });
    reset();
    showToast("Password updated.", "success");

    if (forced) {
      const dest = session?.user?.role === "SUPER_ADMIN" ? "/super" : "/admin";
      window.location.assign(dest);
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-text">
          Account Settings
        </h1>
        <p className="text-sm text-text-muted">
          Signed in as{" "}
          <span className="font-mono-tabular font-medium text-text">
            {session?.user?.adminCode ?? "..."}
          </span>
        </p>
      </div>

      {forced && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-status-delayed/30 bg-status-delayed-bg px-4 py-3 text-sm text-status-delayed"
        >
          You are using a temporary password. Set a new password before
          continuing.
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="currentPassword"
                className="block text-sm font-medium text-text"
              >
                Current Password
              </label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                error={errors.currentPassword?.message}
                {...register("currentPassword")}
              />
              {errors.currentPassword && (
                <p className="text-xs text-status-cancelled">
                  {errors.currentPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-text"
              >
                New Password
              </label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                error={errors.newPassword?.message}
                {...register("newPassword")}
              />
              {errors.newPassword && (
                <p className="text-xs text-status-cancelled">
                  {errors.newPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-text"
              >
                Confirm New Password
              </label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                error={errors.confirmPassword?.message}
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p className="text-xs text-status-cancelled">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-[var(--radius-input)] border border-status-cancelled/30 bg-status-cancelled-bg px-3 py-2 text-sm text-status-cancelled"
              >
                {serverError}
              </div>
            )}

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Updating..." : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
