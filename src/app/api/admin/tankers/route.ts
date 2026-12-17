import type { NextRequest } from "next/server";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { tankerSchema } from "@/lib/validation";
import { verifyCsrfOrigin } from "@/lib/security";
import { jsonError, jsonOk, jsonZodError } from "@/lib/api-response";

export async function GET() {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const tankers = await prisma.tanker.findMany({
    where: { areaId: authRes.admin.areaId! },
    orderBy: [{ isActive: "desc" }, { registrationNo: "asc" }],
  });

  return jsonOk({ tankers });
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("Invalid request origin.", 403, "CSRF_FAILED");
  }

  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = tankerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonZodError(parsed.error);
  }

  const existing = await prisma.tanker.findUnique({
    where: { registrationNo: parsed.data.registrationNo },
  });
  if (existing) {
    return jsonError(
      "A tanker with this registration number already exists.",
      409,
      "CONFLICT"
    );
  }

  const tanker = await prisma.tanker.create({
    data: {
      ...parsed.data,
      areaId: authRes.admin.areaId!,
    },
  });

  return jsonOk({ tanker }, 201);
}
