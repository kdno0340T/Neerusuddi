import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

function applySecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(self)"
  );
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminRoute = pathname.startsWith("/admin");
  const isSuperRoute = pathname.startsWith("/super");
  const isLoginPage = pathname === "/admin/login";
  const isSettingsPage = pathname === "/admin/settings";

  if (!isAdminRoute && !isSuperRoute) {
    return applySecurityHeaders(NextResponse.next());
  }

  const secret = process.env.AUTH_SECRET;
  const cookieName =
    process.env.NODE_ENV === "production"
      ? "__Secure-neerusuddi.session-token"
      : "neerusuddi.session-token";

  const token = await getToken({
    req: request,
    secret,
    cookieName,
  });

  if (isLoginPage) {
    if (token) {
      const dest =
        token.role === "SUPER_ADMIN" ? "/super" : "/admin";
      return applySecurityHeaders(
        NextResponse.redirect(new URL(dest, request.url))
      );
    }
    return applySecurityHeaders(NextResponse.next());
  }

  if (!token) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/admin/login", request.url))
    );
  }

  if (token.mustChangePassword && !isSettingsPage) {
    return applySecurityHeaders(
      NextResponse.redirect(
        new URL("/admin/settings?forcePasswordChange=1", request.url)
      )
    );
  }

  if (isSuperRoute && token.role !== "SUPER_ADMIN") {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/admin", request.url))
    );
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
