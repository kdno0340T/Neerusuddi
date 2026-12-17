import Link from "next/link";
import { Droplets } from "lucide-react";
import { PageTransition } from "@/components/ui/page-transition";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 text-lg font-semibold tracking-tight text-text hover:text-accent transition-colors duration-200 font-display"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-deep-sea text-white">
              <Droplets className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Neerusuddi</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-1 sm:gap-2"
          >
            <Link
              href="/find"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-input)] px-3 text-sm font-medium text-text-muted transition-colors duration-200 hover:bg-bg hover:text-text"
            >
              Find tanker
            </Link>
            <Link
              href="/city"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-input)] px-3 text-sm font-medium text-text-muted transition-colors duration-200 hover:bg-bg hover:text-text"
            >
              City map
            </Link>
            <Link
              href="/complaints/track"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-input)] px-3 text-sm font-medium text-text-muted transition-colors duration-200 hover:bg-bg hover:text-text"
            >
              Track complaint
            </Link>
            <Link
              href="/admin/login"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-input)] border border-border bg-bg px-3.5 text-sm font-medium text-text transition-colors duration-200 hover:border-border-strong hover:bg-accent-soft"
            >
              Admin login
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <PageTransition>{children}</PageTransition>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <p className="font-display text-sm font-semibold text-text">
              Neerusuddi — Mangaluru Pilot
            </p>
            <p className="text-xs text-text-muted">
              Public water tanker tracking and area complaint resolution.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
            <Link href="/find" className="inline-flex min-h-[44px] items-center hover:text-text">
              Find your tanker
            </Link>
            <Link href="/city" className="inline-flex min-h-[44px] items-center hover:text-text">
              City hotspot map
            </Link>
            <Link href="/complaints/new" className="inline-flex min-h-[44px] items-center hover:text-text">
              File a complaint
            </Link>
            <Link href="/admin/login" className="inline-flex min-h-[44px] items-center hover:text-text">
              Admin login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
