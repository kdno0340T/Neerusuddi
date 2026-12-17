import type { ComplaintCategory, ComplaintStatus, TripStatus } from "@prisma/client";
import type { BadgeTone } from "@/components/ui/badge";

export function formatTime(input: Date | string): string {
  const d = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(d);
}

export function formatDateTime(input: Date | string): string {
  const d = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(d);
}

export function tripStatusLabel(status: TripStatus): string {
  switch (status) {
    case "SCHEDULED":
      return "Scheduled";
    case "DISPATCHED":
      return "Dispatched";
    case "ARRIVED":
      return "Arrived";
    case "COMPLETED":
      return "Completed";
    case "DELAYED":
      return "Delayed";
    case "CANCELLED":
      return "Cancelled";
  }
}

export function tripStatusTone(status: TripStatus): BadgeTone {
  switch (status) {
    case "SCHEDULED":
      return "scheduled";
    case "DISPATCHED":
      return "dispatched";
    case "ARRIVED":
    case "COMPLETED":
      return "arrived";
    case "DELAYED":
      return "delayed";
    case "CANCELLED":
      return "cancelled";
  }
}

export function complaintStatusLabel(status: ComplaintStatus): string {
  switch (status) {
    case "OPEN":
      return "Open";
    case "ACKNOWLEDGED":
      return "Acknowledged";
    case "IN_PROGRESS":
      return "In progress";
    case "RESOLVED":
      return "Resolved";
    case "REJECTED":
      return "Rejected";
  }
}

export function complaintStatusTone(status: ComplaintStatus): BadgeTone {
  switch (status) {
    case "OPEN":
      return "delayed";
    case "ACKNOWLEDGED":
      return "scheduled";
    case "IN_PROGRESS":
      return "dispatched";
    case "RESOLVED":
      return "arrived";
    case "REJECTED":
      return "cancelled";
  }
}

export function complaintCategoryLabel(category: ComplaintCategory): string {
  switch (category) {
    case "NO_SUPPLY":
      return "No supply";
    case "INSUFFICIENT_WATER":
      return "Insufficient water";
    case "TANKER_LATE":
      return "Tanker late";
    case "TANKER_NOT_ARRIVED":
      return "Tanker not arrived";
    case "WATER_QUALITY":
      return "Water quality";
    case "OTHER":
      return "Other";
  }
}
