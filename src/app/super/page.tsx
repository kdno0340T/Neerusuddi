import { redirect } from "next/navigation";
import { AdminRole } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SuperAdminClient } from "./super-admin-client";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== AdminRole.SUPER_ADMIN) {
    redirect("/admin/login");
  }

  const [areas, admins] = await Promise.all([
    prisma.area.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { admins: true, tankers: true, deliveryPoints: true },
        },
      },
    }),
    prisma.admin.findMany({
      orderBy: [{ role: "desc" }, { adminCode: "asc" }],
      select: {
        id: true,
        adminCode: true,
        fullName: true,
        phone: true,
        role: true,
        areaId: true,
        isActive: true,
        mustChangePassword: true,
        lastLoginAt: true,
        lockedUntil: true,
        area: {
          select: { id: true, name: true, slug: true },
        },
      },
    }),
  ]);

  return (
    <SuperAdminClient
      initialAreas={areas.map((a) => ({
        id: a.id,
        name: a.name,
        slug: a.slug,
        city: a.city,
        district: a.district,
        state: a.state,
        centroidLat: a.centroidLat,
        centroidLng: a.centroidLng,
        _count: a._count,
      }))}
      initialAdmins={admins.map((adm) => ({
        ...adm,
        lastLoginAt: adm.lastLoginAt ? adm.lastLoginAt.toISOString() : null,
        lockedUntil: adm.lockedUntil ? adm.lockedUntil.toISOString() : null,
      }))}
    />
  );
}
