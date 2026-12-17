import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { AdminRole } from "@prisma/client";
import { prisma } from "./db";
import { verifyPassword } from "./password";
import { loginSchema } from "./validation";

export interface SessionAdmin {
  id: string;
  adminCode: string;
  fullName: string;
  role: AdminRole;
  areaId: string | null;
  mustChangePassword: boolean;
}

declare module "next-auth" {
  interface Session {
    user: SessionAdmin & DefaultSession["user"];
  }
  interface User extends SessionAdmin {
    name?: string | null;
  }
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 hours
  },
  pages: {
    signIn: "/admin/login",
  },
  cookies: {
    sessionToken: {
      name:
        process.env.NODE_ENV === "production"
          ? "__Secure-neerusuddi.session-token"
          : "neerusuddi.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  providers: [
    Credentials({
      credentials: {
        adminCode: { label: "Admin ID", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        const { adminCode, password } = parsed.data;
        const admin = await prisma.admin.findUnique({
          where: { adminCode },
        });

        if (!admin || !admin.isActive) {
          return null;
        }

        const now = new Date();
        if (admin.lockedUntil && admin.lockedUntil > now) {
          return null;
        }

        const valid = await verifyPassword(admin.passwordHash, password);
        if (!valid) {
          const nextFailed = admin.failedLoginCount + 1;
          const shouldLock = nextFailed >= MAX_FAILED_ATTEMPTS;
          await prisma.admin.update({
            where: { id: admin.id },
            data: {
              failedLoginCount: shouldLock ? 0 : nextFailed,
              lockedUntil: shouldLock
                ? new Date(now.getTime() + LOCKOUT_DURATION_MS)
                : null,
            },
          });
          return null;
        }

        await prisma.admin.update({
          where: { id: admin.id },
          data: {
            failedLoginCount: 0,
            lockedUntil: null,
            lastLoginAt: now,
          },
        });

        return {
          id: admin.id,
          adminCode: admin.adminCode,
          fullName: admin.fullName,
          role: admin.role,
          areaId: admin.areaId,
          mustChangePassword: admin.mustChangePassword,
          name: admin.fullName,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.adminCode = user.adminCode;
        token.fullName = user.fullName;
        token.role = user.role;
        token.areaId = user.areaId;
        token.mustChangePassword = user.mustChangePassword;
      }
      if (trigger === "update" && token.id) {
        const fresh = await prisma.admin.findUnique({
          where: { id: String(token.id) },
          select: { mustChangePassword: true },
        });
        if (fresh) {
          token.mustChangePassword = fresh.mustChangePassword;
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        ...session.user,
        id: String(token.id),
        adminCode: String(token.adminCode),
        fullName: String(token.fullName),
        role: token.role as AdminRole,
        areaId: (token.areaId as string | null) ?? null,
        mustChangePassword: Boolean(token.mustChangePassword),
      };
      return session;
    },
  },
});
