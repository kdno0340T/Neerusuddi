import { AdminRole } from "@prisma/client";

export interface AreaScopedAdmin {
  role: AdminRole;
  areaId: string | null;
}

/**
 * Check whether an admin is allowed to access a specific area's records.
 * Area admins are strictly scoped to their session's `areaId`.
 */
export function canAccessArea(
  admin: AreaScopedAdmin,
  targetAreaId: string
): boolean {
  if (admin.role === AdminRole.SUPER_ADMIN) {
    return true;
  }
  return Boolean(admin.areaId && admin.areaId === targetAreaId);
}
