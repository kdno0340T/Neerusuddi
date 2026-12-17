import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { trackComplaintSchema } from "@/lib/validation";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function GET(request: NextRequest) {
  const ticketNo = request.nextUrl.searchParams.get("ticketNo") ?? "";
  const contactPhone = request.nextUrl.searchParams.get("contactPhone") ?? "";

  const parsed = trackComplaintSchema.safeParse({ ticketNo, contactPhone });
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const complaint = await prisma.complaint.findFirst({
    where: {
      ticketNo: parsed.data.ticketNo,
      contactPhone: parsed.data.contactPhone,
    },
    select: {
      ticketNo: true,
      category: true,
      description: true,
      status: true,
      resolutionNote: true,
      resolvedAt: true,
      createdAt: true,
      area: { select: { name: true, slug: true } },
      deliveryPoint: { select: { name: true } },
      events: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          type: true,
          fromStatus: true,
          toStatus: true,
          publicNote: true,
          createdAt: true,
        },
      },
    },
  });

  if (!complaint) {
    return jsonError(
      "No complaint found matching that ticket number and mobile number.",
      404,
      "NOT_FOUND"
    );
  }

  return jsonOk({ complaint });
}
