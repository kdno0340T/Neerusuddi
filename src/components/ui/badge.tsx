import * as React from "react";
import { cn } from "@/lib/cn";

export type BadgeTone =
  | "scheduled"
  | "dispatched"
  | "arrived"
  | "delayed"
  | "cancelled"
  | "neutral";

const toneClasses: Record<BadgeTone, string> = {
  scheduled: "bg-status-scheduled-bg text-status-scheduled border-status-scheduled/20",
  dispatched: "bg-status-dispatched-bg text-status-dispatched border-status-dispatched/20",
  arrived: "bg-status-arrived-bg text-status-arrived border-status-arrived/20",
  delayed: "bg-status-delayed-bg text-status-delayed border-status-delayed/20",
  cancelled: "bg-status-cancelled-bg text-status-cancelled border-status-cancelled/20",
  neutral: "bg-bg text-text-muted border-border",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[var(--radius-badge)] border px-2.5 py-0.5 text-xs font-medium tracking-tight transition-opacity duration-200",
        toneClasses[tone],
        className
      )}
      {...props}
    />
  );
}
