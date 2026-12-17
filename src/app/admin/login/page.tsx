"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Droplets, ArrowLeft } from "lucide-react";
import { loginSchema } from "@/lib/validation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type LoginFormValues = z.input<typeof loginSchema>;

export default function AdminLoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      adminCode: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    const res = await signIn("credentials", {
      adminCode: values.adminCode.trim().toUpperCase(),
      password: values.password,
      redirect: false,
    });

    if (!res || res.error) {
      if (res?.status === 429) {
        setServerError("Too many login attempts. Wait 15 minutes and try again.");
      } else {
        setServerError("Admin ID or password is incorrect.");
      }
      return;
    }

    const session = await getSession();
    const dest = session?.user?.role === "SUPER_ADMIN" ? "/super" : "/admin";
    router.push(dest);
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-4xl items-center justify-center py-6">
      <div className="grid w-full grid-cols-1 overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-[var(--shadow-card)] md:grid-cols-2">
        {/* Left: Calm deep-sea brand panel */}
        <div className="flex flex-col justify-between gap-8 bg-deep-sea p-8 text-[#FBF9F4] sm:p-10">
          <div className="space-y-6">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2.5 text-base font-semibold tracking-tight text-[#FBF9F4] font-display"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-accent text-white">
                <Droplets className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Neerusuddi</span>
            </Link>

            <div className="space-y-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Area Operations Portal
              </h1>
              <p className="text-sm leading-relaxed text-[#D7E9E4]/85">
                Sign in with your assigned Mangaluru Admin ID to log tanker
                dispatches, share live vehicle positions, and resolve resident
                complaints.
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-white/15 pt-6 text-xs text-[#D7E9E4]/80">
            <p>Each administrator manages one assigned service area.</p>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-[#FBF9F4] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to public portal</span>
            </Link>
          </div>
        </div>

        {/* Right: Sign-in form */}
        <div className="flex flex-col justify-center p-8 sm:p-10">
          <div className="mb-6 space-y-1">
            <h2 className="font-display text-xl font-semibold text-text">
              Administrator Sign In
            </h2>
            <p className="text-xs text-text-muted">
              Enter your personal Admin ID and password.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="adminCode"
                className="block text-sm font-medium text-text"
              >
                Admin ID
              </label>
              <Input
                id="adminCode"
                type="text"
                autoComplete="username"
                placeholder="MNG-KDR-01"
                className="font-mono-tabular uppercase"
                error={errors.adminCode?.message}
                {...register("adminCode")}
              />
              {errors.adminCode && (
                <p className="text-xs text-status-cancelled">
                  {errors.adminCode.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-text"
              >
                Password
              </label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                error={errors.password?.message}
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-status-cancelled">
                  {errors.password.message}
                </p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-[var(--radius-input)] border border-status-cancelled/30 bg-status-cancelled-bg px-3.5 py-2.5 text-sm text-status-cancelled"
              >
                {serverError}
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>

            <p className="text-xs text-text-muted">
              Password resets are issued by the Super Administrator.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
