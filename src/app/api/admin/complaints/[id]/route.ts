import type { NextRequest } from "next/server";
import { ComplaintStatus } from "@prisma/client";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { updateComplaintSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { publishAreaEvent } from "@/lib/events";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const { id } = await context.params;
  const complaint = await prisma.complaint.findUnique({
    where: { id },
    include: {
      area: { select: { id: true, name: true } },
      deliveryPoint: { select: { id: true, name: true } },
      events: {
        orderBy: { createdAt: "asc" },
        include: {
          admin: { select: { adminCode: true, fullName: true } },
        },
      },
    },
  });

  if (!complaint || complaint.areaId !== authRes.admin.areaId) {
    return jsonError("Complaint not found in your area.", 404, "NOT_FOUND");
  }

  return jsonOk({ complaint });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const { id } = await context.params;
  const existing = await prisma.complaint.findUnique({ where: { id } });
  if (!existing || existing.areaId !== authRes.admin.areaId) {
    return jsonError("Complaint not found in your area.", 404, "NOT_FOUND");
  }

  const body = await request.json().catch(() => null);
  const parsed = updateComplaintSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const isTerminal =
    parsed.data.status === ComplaintStatus.RESOLVED ||
    parsed.data.status === ComplaintStatus.REJECTED;

  const updated = await prisma.complaint.update({
    where: { id },
    data: {
      status: parsed.data.status,
      handledByAdminId: authRes.admin.id,
      resolutionNote: isTerminal ? parsed.data.publicNote : existing.resolutionNote,
      resolvedAt: isTerminal ? new Date() : existing.resolvedAt,
      events: {
        create: {
          adminId: authRes.admin.id,
          type: "STATUS_CHANGED",
          fromStatus: existing.status,
          toStatus: parsed.data.status,
          publicNote: parsed.data.publicNote,
          internalNote: parsed.data.internalNote ?? null,
        },
      },
    },
    include: {
      area: { select: { id: true, name: true } },
      deliveryPoint: { select: { id: true, name: true } },
      events: {
        orderBy: { createdAt: "asc" },
        include: {
          admin: { select: { adminCode: true, fullName: true } },
        },
      },
    },
  });

  publishAreaEvent({
    type: "complaint.updated",
    areaId: existing.areaId,
    complaintId: id,
    timestamp: new Date().toISOString(),
  });

  return jsonOk({ complaint: updated });
}
