import { ComplaintStatus } from "@prisma/client";
import { requireAreaAdminSession } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { jsonOk } from "@/lib/api-response";

export async function GET() {
  const authRes = await requireAreaAdminSession();
  if (authRes.errorResponse) return authRes.errorResponse;

  const openCount = await prisma.complaint.count({
    where: {
      areaId: authRes.admin.areaId!,
      status: {
        in: [
          ComplaintStatus.OPEN,
          ComplaintStatus.ACKNOWLEDGED,
          ComplaintStatus.IN_PROGRESS,
        ],
      },
    },
  });

  return jsonOk({ openCount });
}
