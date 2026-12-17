import { prisma } from "@/lib/db";
import { ComplaintForm } from "./complaint-form";

export const dynamic = "force-dynamic";

export default async function NewComplaintPage({
  searchParams,
}: {
  searchParams: Promise<{ area?: string }>;
}) {
  const { area: prefillSlug } = await searchParams;

  const areas = await prisma.area.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      centroidLat: true,
      centroidLng: true,
      deliveryPoints: {
        orderBy: { name: "asc" },
        select: { id: true, name: true, lat: true, lng: true },
      },
    },
  });

  return <ComplaintForm areas={areas} prefillSlug={prefillSlug ?? ""} />;
}
