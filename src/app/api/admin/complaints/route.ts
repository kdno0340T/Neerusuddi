import type { NextRequest } from "next/server";
import { ComplaintCategory, ComplaintStatus } from "@prisma/client";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { jsonOk } from "@/lib/api-response";

const UNRESOLVED_STATUSES: ComplaintStatus[] = [
  ComplaintStatus.OPEN,
  ComplaintStatus.ACKNOWLEDGED,
  ComplaintStatus.IN_PROGRESS,
];

export async function GET(request: NextRequest) {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const areaId = authRes.admin.areaId!;
  const { searchParams } = request.nextUrl;
  const statusParam = searchParams.get("status");
  const categoryParam = searchParams.get("category");
  const ticketParam = searchParams.get("ticket")?.trim().toUpperCase();

  const where: {
    areaId: string;
    status?: ComplaintStatus;
    category?: ComplaintCategory;
    ticketNo?: { contains: string; mode: "insensitive" };
  } = { areaId };

  if (
    statusParam &&
    Object.values(ComplaintStatus).includes(statusParam as ComplaintStatus)
  ) {
    where.status = statusParam as ComplaintStatus;
  }

  if (
    categoryParam &&
    Object.values(ComplaintCategory).includes(categoryParam as ComplaintCategory)
  ) {
    where.category = categoryParam as ComplaintCategory;
  }

  if (ticketParam) {
    where.ticketNo = { contains: ticketParam, mode: "insensitive" };
  }

  const [area, complaints] = await Promise.all([
    prisma.area.findUnique({
      where: { id: areaId },
      select: { id: true, name: true, slug: true },
    }),
    prisma.complaint.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      include: {
        deliveryPoint: { select: { id: true, name: true } },
      },
    }),
  ]);

  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  return jsonOk({
    area,
    complaints: complaints.map((c) => ({
      ...c,
      isOverdue:
        UNRESOLVED_STATUSES.includes(c.status) && c.createdAt < fourteenDaysAgo,
    })),
  });
}
