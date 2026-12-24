import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  type AdminRole,
  type Permission,
  hasPermission,
  isAdminRole,
} from "@greenexpo/contracts/rbac";
import { Prisma, prisma, isDatabaseConfigured } from "@greenexpo/db";
import {
  getAdminTokenVersion,
  invalidateCatalogCache,
  setAdminTokenVersion,
} from "@greenexpo/db/redis";

export const ADMIN_COOKIE_NAME = "ctge_admin_session";
const ADMIN_JWT_AUDIENCE = "ctge-admin-plane";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours

export interface AdminSessionPayload {
  sub: string;
  email: string;
  role: AdminRole;
  ver: number;
  aud: string;
}

/**
 * Fail-fast JWT secret lookup: NEVER falls back to a hardcoded secret in production.
 */
export function getJwtSecretBytes(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < 32) {
      throw new Error(
        "CRITICAL SECURITY ERROR: JWT_SECRET must be configured with >= 32 characters in production."
      );
    }
    return new TextEncoder().encode(secret);
  }
  return new TextEncoder().encode(
    secret || "dev-only-local-ephemeral-secret-not-for-prod-32chars"
  );
}

export async function signAdminToken(user: {
  id: string;
  email: string;
  role: AdminRole;
  tokenVersion: number;
}): Promise<string> {
  return new SignJWT({
    email: user.email,
    role: user.role,
    ver: user.tokenVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setAudience(ADMIN_JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecretBytes());
}

export async function verifyAdminToken(
  token: string | undefined | null
): Promise<AdminSessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      audience: ADMIN_JWT_AUDIENCE,
    });
    if (
      !isAdminRole(payload.role) ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.ver !== "number"
    ) {
      return null;
    }

    // Instant RBAC revocation check via Redis (with DB fallback)
    const cached = await getAdminTokenVersion(payload.sub);
    if (cached) {
      if (!cached.isActive || cached.version !== payload.ver) return null;
    } else if (isDatabaseConfigured()) {
      const dbUser = await prisma.adminUser.findUnique({
        where: { id: payload.sub },
        select: { isActive: true, tokenVersion: true, role: true },
      });
      if (!dbUser || !dbUser.isActive || dbUser.tokenVersion !== payload.ver) {
        return null;
      }
      await setAdminTokenVersion(payload.sub, dbUser.tokenVersion, dbUser.isActive);
    }

    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      ver: payload.ver,
      aud: ADMIN_JWT_AUDIENCE,
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  return verifyAdminToken(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
}

/**
 * CSRF defense for state-changing requests (Fetch Metadata + Origin fallback).
 */
export function verifyCsrf(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite) {
    return secFetchSite === "same-origin" || secFetchSite === "none";
  }

  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return false;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function requirePermission(
  req: NextRequest,
  permission: Permission
): Promise<
  | { ok: true; session: AdminSessionPayload }
  | { ok: false; response: NextResponse }
> {
  if (!verifyCsrf(req)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "CSRF validation failed." },
        { status: 403 }
      ),
    };
  }

  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized — vui lòng đăng nhập." },
        { status: 401 }
      ),
    };
  }

  if (!hasPermission(session.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden — tài khoản không đủ quyền thực hiện thao tác này." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, session };
}

export function attachAdminSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearAdminSessionCookie(res: NextResponse) {
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function authenticateAdmin(emailInput: string, passwordInput: string) {
  if (!isDatabaseConfigured()) return null;
  const email = emailInput.trim().toLowerCase();
  const user = await prisma.adminUser.findUnique({ where: { email } });
  if (!user || !user.isActive) return null;

  const match = await bcrypt.compare(passwordInput, user.passwordHash);
  if (!match) return null;

  await prisma.adminUser
    .update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    .catch(() => {});
  await setAdminTokenVersion(user.id, user.tokenVersion, user.isActive);

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role as AdminRole,
    tokenVersion: user.tokenVersion,
  };
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export async function writeAuditLog(params: {
  req: NextRequest;
  session?: AdminSessionPayload | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  detail?: Record<string, unknown>;
}) {
  if (!isDatabaseConfigured()) return;
  await prisma.auditLog
    .create({
      data: {
        adminUserId: params.session?.sub ?? null,
        actorEmail: params.session?.email ?? null,
        actorRole: params.session?.role ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        ipAddress: getClientIp(params.req),
        userAgent: params.req.headers.get("user-agent")?.slice(0, 240) ?? null,
        detail: (params.detail ?? {}) as Prisma.InputJsonValue,
      },
    })
    .catch(() => {});
}

/**
 * Invalidates Redis catalog cache and triggers internal revalidation on apps/web.
 */
export async function syncPublicCache(paths: string[] = ["/"]) {
  await invalidateCatalogCache();

  const publicUrl = process.env.PUBLIC_INTERNAL_URL?.trim();
  const secret = process.env.REVALIDATE_SECRET?.trim();
  if (!publicUrl || !secret) return;

  await fetch(`${publicUrl.replace(/\/+$/, "")}/api/internal/revalidate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-revalidate-secret": secret,
    },
    body: JSON.stringify({ paths }),
  }).catch(() => {});
}
