"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import {
  Droplets,
  LayoutDashboard,
  Truck,
  PlusCircle,
  MapPin,
  MessageSquareWarning,
  BarChart3,
  Settings,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { PageTransition } from "@/components/ui/page-transition";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/trips", label: "Trips", icon: Truck },
  { href: "/admin/trips/new", label: "Log a trip", icon: PlusCircle },
  { href: "/admin/complaints", label: "Complaints", icon: MessageSquareWarning, showBadge: true },
  { href: "/admin/tankers", label: "Tankers", icon: Truck },
  { href: "/admin/delivery-points", label: "Delivery points", icon: MapPin },
  { href: "/admin/insights", label: "Insights", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const { data: counts } = useQuery<{ openCount: number }>({
    queryKey: ["admin-complaints-count"],
    queryFn: async () => {
      const res = await fetch("/api/admin/complaints/count");
      if (!res.ok) return { openCount: 0 };
      return res.json();
    },
    enabled: pathname !== "/admin/login" && session?.user?.role === "AREA_ADMIN",
    refetchInterval: 15_000,
  });

  if (pathname === "/admin/login") {
    return <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>;
  }

  const openCount = counts?.openCount ?? 0;

  return (
    <div className="min-h-screen bg-bg md:flex">
      <aside className="border-b border-border bg-surface md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-b-0">
        <div className="flex min-h-[60px] items-center justify-between border-b border-border px-4">
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold tracking-tight text-text hover:text-accent transition-colors duration-150"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-badge)] bg-accent text-white">
              <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>Neerusuddi Admin</span>
          </Link>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname === item.href ||
                  (item.href !== "/admin/trips/new" &&
                    pathname.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-[44px] items-center justify-between rounded-[var(--radius-input)] px-3 text-sm font-medium transition-colors duration-150",
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-text-muted hover:bg-bg hover:text-text"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.showBadge && openCount > 0 && (
                  <span className="font-mono-tabular inline-flex min-w-[22px] items-center justify-center rounded-[var(--radius-badge)] bg-status-delayed-bg px-1.5 py-0.5 text-xs font-semibold text-status-delayed">
                    {openCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          {session?.user && (
            <div className="mb-2 px-3 py-1">
              <p className="text-xs font-medium text-text truncate">
                {session.user.fullName}
              </p>
              <p className="font-mono-tabular text-xs text-text-muted">
                {session.user.adminCode}
              </p>
            </div>
          )}
          <Link
            href="/"
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[var(--radius-input)] px-3 text-sm font-medium text-text-muted transition-colors duration-150 hover:bg-bg hover:text-text"
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Public site</span>
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/admin/login" })}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[var(--radius-input)] px-3 text-sm font-medium text-text-muted transition-colors duration-150 hover:bg-bg hover:text-text cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
      <main className="flex-1 px-4 py-6 sm:px-8">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
