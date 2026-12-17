import type { NextRequest } from "next/server";
import { ComplaintStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createComplaintSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyCsrfOrigin } from "@/lib/security";
import { publishAreaEvent } from "@/lib/events";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

async function generateTicketNo(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `WL-${year}-`;

  const latest = await prisma.complaint.findFirst({
    where: { ticketNo: { startsWith: prefix } },
    orderBy: { ticketNo: "desc" },
    select: { ticketNo: true },
  });

  let nextNum = 1;
  if (latest) {
    const tail = latest.ticketNo.slice(prefix.length);
    const parsed = Number.parseInt(tail, 10);
    if (!Number.isNaN(parsed)) {
      nextNum = parsed + 1;
    }
  }

  return `${prefix}${String(nextNum).padStart(6, "0")}`;
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`complaint:${ip}`, 12, 15 * 60 * 1000);
  if (!limit.allowed) {
    return jsonError(
      "Too many complaint submissions from this network. Wait 15 minutes and try again.",
      429,
      "RATE_LIMITED"
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createComplaintSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const area = await prisma.area.findUnique({
    where: { id: parsed.data.areaId },
    select: { id: true, isActive: true },
  });
  if (!area || !area.isActive) {
    return jsonError("Selected area was not found.", 404, "AREA_NOT_FOUND");
  }

  let deliveryPointId: string | null = null;
  if (parsed.data.deliveryPointId) {
    const dp = await prisma.deliveryPoint.findUnique({
      where: { id: parsed.data.deliveryPointId },
      select: { id: true, areaId: true },
    });
    if (!dp || dp.areaId !== area.id) {
      return jsonError(
        "Selected delivery point does not belong to this area.",
        400,
        "INVALID_DELIVERY_POINT"
      );
    }
    deliveryPointId = dp.id;
  }

  const ticketNo = await generateTicketNo();

  const complaint = await prisma.complaint.create({
    data: {
      ticketNo,
      areaId: area.id,
      deliveryPointId,
      tripId: parsed.data.tripId ?? null,
      category: parsed.data.category,
      description: parsed.data.description,
      contactName: parsed.data.contactName,
      contactPhone: parsed.data.contactPhone,
      lat: parsed.data.lat ?? null,
      lng: parsed.data.lng ?? null,
      status: ComplaintStatus.OPEN,
      events: {
        create: {
          adminId: null,
          type: "SUBMITTED",
          fromStatus: null,
          toStatus: ComplaintStatus.OPEN,
          publicNote: "Complaint received and queued for area administrator.",
        },
      },
    },
    select: {
      id: true,
      ticketNo: true,
      status: true,
      createdAt: true,
    },
  });

  publishAreaEvent({
    type: "complaint.created",
    areaId: area.id,
    complaintId: complaint.id,
    timestamp: new Date().toISOString(),
  });

  return jsonOk({ complaint }, 201);
}
