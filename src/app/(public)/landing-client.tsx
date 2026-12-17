"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Compass, Shield } from "lucide-react";
import type { AreaSeveritySummary, HotspotPoint } from "@/lib/hotspots";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const AreaMap = dynamic(
  () => import("@/components/map/area-map").then((m) => m.AreaMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-80 w-full" />,
  }
);

export interface LandingStats {
  areasServed: number;
  tripsToday: number;
  openComplaints: number;
}

export function LandingClient({
  stats,
  areas,
  heatmapPoints,
}: {
  stats: LandingStats;
  areas: AreaSeveritySummary[];
  heatmapPoints: HotspotPoint[];
}) {
  const router = useRouter();
  const routeSectionRef = React.useRef<HTMLElement | null>(null);
  const routePathRef = React.useRef<SVGPathElement | null>(null);
  const tankerIconRef = React.useRef<SVGGElement | null>(null);

  const [displayStats, setDisplayStats] = React.useState<LandingStats>({
    areasServed: 0,
    tripsToday: 0,
    openComplaints: 0,
  });

  // GSAP ScrollTrigger: tanker route line draw + moving icon + live count-up
  React.useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      setDisplayStats(stats);
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const path = routePathRef.current;
      const icon = tankerIconRef.current;

      if (path) {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: routeSectionRef.current,
            start: "top 75%",
            end: "bottom 65%",
            scrub: 0.6,
          },
        });

        tl.to(path, { strokeDashoffset: 0, ease: "none" }, 0);

        if (icon) {
          const tracker = { progress: 0 };
          tl.to(
            tracker,
            {
              progress: 1,
              ease: "none",
              onUpdate: () => {
                const pt = path.getPointAtLength(tracker.progress * len);
                icon.setAttribute(
                  "transform",
                  `translate(${pt.x - 14}, ${pt.y - 14})`
                );
              },
            },
            0
          );
        }
      }

      const counter = { a: 0, t: 0, c: 0 };
      gsap.to(counter, {
        a: stats.areasServed,
        t: stats.tripsToday,
        c: stats.openComplaints,
        duration: 1.1,
        ease: "power2.out",
        scrollTrigger: {
          trigger: routeSectionRef.current,
          start: "top 80%",
          once: true,
        },
        onUpdate: () => {
          setDisplayStats({
            areasServed: Math.round(counter.a),
            tripsToday: Math.round(counter.t),
            openComplaints: Math.round(counter.c),
          });
        },
      });
    }, routeSectionRef);

    return () => ctx.revert();
  }, [stats]);

  const headlineLines = [
    "Track municipal water",
    "tankers across Mangaluru.",
  ];

  return (
    <div>
      {/* Section 1: Sand Hero with drifting SVG wave lines & two choice cards */}
      <section className="relative overflow-hidden bg-bg py-14 sm:py-20">
        {/* Drifting SVG wave lines */}
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 w-full opacity-35"
          animate={{ x: [0, -24, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M0,192 C240,128 480,256 720,192 C960,128 1200,256 1440,192"
            fill="none"
            stroke="#1B7F7A"
            strokeWidth="1.5"
          />
          <path
            d="M0,240 C300,176 600,288 900,224 C1150,176 1300,240 1440,210"
            fill="none"
            stroke="#C9BEAB"
            strokeWidth="1.5"
          />
        </motion.svg>

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl space-y-5">
            <p className="font-mono-tabular text-xs font-medium uppercase tracking-widest text-accent">
              Mangaluru Pilot · Coastal Calm
            </p>
            <h1 className="font-display text-4xl font-semibold tracking-tight text-text sm:text-5xl lg:text-6xl leading-[1.08]">
              {headlineLines.map((line, i) => (
                <motion.span
                  key={line}
                  className="block"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.45,
                    delay: i * 0.12,
                    ease: "easeOut",
                  }}
                >
                  {line}
                </motion.span>
              ))}
            </h1>
            <p className="max-w-xl text-base text-text-muted sm:text-lg">
              Live dispatch times, stop progress, and area complaint tracking
              from one shared record.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            <Link href="/find" className="group block">
              <Card
                interactive
                className="h-full border-border bg-surface p-2 transition-transform duration-200 group-hover:translate-x-1"
              >
                <CardContent className="flex h-full flex-col justify-between gap-6 p-6 sm:p-8">
                  <div className="space-y-3">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] bg-accent-soft text-deep-sea">
                      <Compass className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h2 className="font-display text-2xl font-semibold text-text">
                      I&apos;m a resident
                    </h2>
                    <p className="text-sm leading-relaxed text-text-muted">
                      Check when the next water tanker reaches your locality,
                      see live vehicle position, or file a supply complaint.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-accent group-hover:gap-3 transition-all duration-200">
                    <span>Find my area tanker</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/admin/login" className="group block">
              <Card
                interactive
                className="h-full border-border bg-surface p-2 transition-transform duration-200 group-hover:translate-x-1"
              >
                <CardContent className="flex h-full flex-col justify-between gap-6 p-6 sm:p-8">
                  <div className="space-y-3">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] bg-bg text-deep-sea border border-border">
                      <Shield className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h2 className="font-display text-2xl font-semibold text-text">
                      I&apos;m an area administrator
                    </h2>
                    <p className="text-sm leading-relaxed text-text-muted">
                      Log tanker dispatches, update arrival times and live GPS
                      location, and resolve complaints for your assigned area.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-deep-sea group-hover:gap-3 transition-all duration-200">
                    <span>Sign in with Admin ID</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>
        </div>
      </section>

      {/* Section 2: Deep Sea band with ScrollTrigger route-draw + live DB stats */}
      <section
        ref={routeSectionRef}
        className="bg-deep-sea py-16 text-[#FBF9F4] sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
            <div className="space-y-3">
              <p className="font-mono-tabular text-xs uppercase tracking-widest text-accent-soft">
                Live Dispatch Feed
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                From depot to neighbourhood stop, updated in real time.
              </h2>
              <p className="text-sm leading-relaxed text-[#D7E9E4]/85">
                Every status update or stop arrival saved by an area
                administrator pushes directly to residents within seconds.
              </p>
            </div>

            <div className="rounded-[var(--radius-card)] border border-white/15 bg-white/5 p-6">
              <svg
                viewBox="0 0 420 110"
                className="w-full overflow-visible"
                aria-label="Tanker delivery route illustration"
              >
                <path
                  d="M24,78 C110,20 190,95 270,40 C320,12 360,55 396,36"
                  fill="none"
                  stroke="rgba(215, 233, 228, 0.2)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  ref={routePathRef}
                  d="M24,78 C110,20 190,95 270,40 C320,12 360,55 396,36"
                  fill="none"
                  stroke="#D7E9E4"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="24" cy="78" r="5" fill="#D99A2B" />
                <circle cx="270" cy="40" r="5" fill="#1B7F7A" />
                <circle cx="396" cy="36" r="5" fill="#C8553D" />
                <g ref={tankerIconRef} transform="translate(10, 64)">
                  <circle cx="14" cy="14" r="12" fill="#C8553D" stroke="#FBF9F4" strokeWidth="2.5" />
                </g>
              </svg>
              <div className="mt-2 flex justify-between font-mono-tabular text-[11px] text-[#D7E9E4]/80">
                <span>Depot</span>
                <span>Stop 1</span>
                <span>Final stop</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-[var(--radius-card)] border border-white/15 bg-white/5 p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-[#D7E9E4]/80">
                Areas Served
              </p>
              <p className="mt-2 font-mono-tabular text-4xl font-semibold text-[#FBF9F4]">
                {displayStats.areasServed}
              </p>
            </div>
            <div className="rounded-[var(--radius-card)] border border-white/15 bg-white/5 p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-[#D7E9E4]/80">
                Trips Logged Today
              </p>
              <p className="mt-2 font-mono-tabular text-4xl font-semibold text-[#FBF9F4]">
                {displayStats.tripsToday}
              </p>
            </div>
            <div className="rounded-[var(--radius-card)] border border-white/15 bg-white/5 p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-[#D7E9E4]/80">
                Open Complaints
              </p>
              <p className="mt-2 font-mono-tabular text-4xl font-semibold text-[#FBF9F4]">
                {displayStats.openComplaints}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Sand City Hotspot Preview */}
      <section className="bg-bg py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-text">
                City Supply Overview
              </h2>
              <p className="text-sm text-text-muted">
                14-day unresolved complaint density and area severity across Mangaluru.
              </p>
            </div>
            <Link href="/city">
              <Button variant="terracotta">Open city hotspot map</Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <AreaMap
                center={[74.856, 12.905]}
                zoom={11.5}
                className="h-80 sm:h-96"
                heatmapPoints={heatmapPoints}
                areaMarkers={areas.map((a) => ({
                  slug: a.slug,
                  name: a.name,
                  lat: a.centroidLat,
                  lng: a.centroidLng,
                  score: a.severityScore,
                }))}
                fitAreaBounds
                showLegend
                onAreaClick={(slug) => router.push(`/area/${slug}`)}
              />
            </div>

            <div className="lg:col-span-2 grid grid-cols-1 gap-3">
              {areas.slice(0, 4).map((area, idx) => (
                <motion.div
                  key={area.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.28, delay: idx * 0.05 }}
                >
                  <Link href={`/area/${area.slug}`} className="block">
                    <Card interactive>
                      <CardContent className="flex items-center justify-between gap-3 p-4">
                        <div>
                          <p className="font-display text-base font-semibold text-text">
                            {area.name}
                          </p>
                          <p className="font-mono-tabular text-xs text-text-muted">
                            {area.unresolvedComplaints14d} open ·{" "}
                            {area.delayedOrCancelledTrips14d} disrupted
                          </p>
                        </div>
                        <Badge
                          tone={
                            area.severityScore >= 5
                              ? "cancelled"
                              : area.severityScore >= 2
                                ? "delayed"
                                : "arrived"
                          }
                          className="font-mono-tabular"
                        >
                          Score {area.severityScore}
                        </Badge>
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
