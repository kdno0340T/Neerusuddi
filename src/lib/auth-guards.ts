import { AdminRole } from "@prisma/client";
import { auth, type SessionAdmin } from "./auth";
import { jsonError } from "./api-response";
import { prisma } from "./db";

export interface AuthResult {
  admin: SessionAdmin;
  errorResponse: null;
}

export interface AuthFailure {
  admin: null;
  errorResponse: ReturnType<typeof jsonError>;
}

/**
 * Require an authenticated, active admin session (AREA_ADMIN or SUPER_ADMIN).
 * Always re-checks `isActive` and `mustChangePassword` from the DB.
 */
export async function requireAdminSession(): Promise<AuthResult | AuthFailure> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      admin: null,
      errorResponse: jsonError("Authentication required.", 401, "UNAUTHORIZED"),
    };
  }

  const dbAdmin = await prisma.admin.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      adminCode: true,
      fullName: true,
      role: true,
      areaId: true,
      isActive: true,
      mustChangePassword: true,
    },
  });

  if (!dbAdmin || !dbAdmin.isActive) {
    return {
      admin: null,
      errorResponse: jsonError("Account is inactive or unavailable.", 401, "UNAUTHORIZED"),
    };
  }

  return {
    admin: {
      id: dbAdmin.id,
      adminCode: dbAdmin.adminCode,
      fullName: dbAdmin.fullName,
      role: dbAdmin.role,
      areaId: dbAdmin.areaId,
      mustChangePassword: dbAdmin.mustChangePassword,
    },
    errorResponse: null,
  };
}

/** Require an authenticated AREA_ADMIN with an assigned areaId. */
export async function requireAreaAdminSession(): Promise<AuthResult | AuthFailure> {
  const res = await requireAdminSession();
  if (res.errorResponse) return res;

  if (res.admin.role !== AdminRole.AREA_ADMIN || !res.admin.areaId) {
    return {
      admin: null,
      errorResponse: jsonError(
        "Area administrator access required.",
        403,
        "FORBIDDEN"
      ),
    };
  }

  return res;
}

/** Require an authenticated SUPER_ADMIN. */
export async function requireSuperAdminSession(): Promise<AuthResult | AuthFailure> {
  const res = await requireAdminSession();
  if (res.errorResponse) return res;

  if (res.admin.role !== AdminRole.SUPER_ADMIN) {
    return {
      admin: null,
      errorResponse: jsonError(
        "Super administrator access required.",
        403,
        "FORBIDDEN"
      ),
    };
  }

  return res;
}

export { canAccessArea } from "./area-access";
