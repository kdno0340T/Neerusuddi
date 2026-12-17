"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { Droplets, ExternalLink, LogOut, ShieldCheck } from "lucide-react";
import { PageTransition } from "@/components/ui/page-transition";

export function SuperShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg md:flex">
      <aside className="border-b border-border bg-surface md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:border-b-0">
        <div className="flex min-h-[60px] items-center justify-between border-b border-border px-4">
          <Link
            href="/super"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold tracking-tight text-text hover:text-accent transition-colors duration-150"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-badge)] bg-accent text-white">
              <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>Neerusuddi Super</span>
          </Link>
        </div>

        <nav aria-label="Super admin navigation" className="flex-1 space-y-1 p-3">
          <Link
            href="/super"
            className="flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-input)] bg-accent-soft px-3 text-sm font-medium text-accent"
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Areas &amp; Admins</span>
          </Link>
        </nav>

        <div className="border-t border-border p-3 space-y-1">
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
