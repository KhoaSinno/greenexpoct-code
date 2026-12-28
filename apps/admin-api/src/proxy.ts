import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const ADMIN_COOKIE_NAME = "ctge_admin_session";
const ADMIN_JWT_AUDIENCE = "ctge-admin-plane";

function getSecret(): Uint8Array | null {
  const secret = process.env.JWT_SECRET?.trim();
  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < 32) return null;
    return new TextEncoder().encode(secret);
  }
  return new TextEncoder().encode(
    secret || "dev-only-local-ephemeral-secret-not-for-prod-32chars"
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname === "/login" ||
    pathname === "/api/health" ||
    pathname === "/api/admin/auth/login" ||
    pathname === "/api/admin/auth/logout"
  ) {
    return NextResponse.next();
  }

  const secret = getSecret();
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;

  let authenticated = false;
  if (secret && token) {
    try {
      const { payload } = await jwtVerify(token, secret, {
        audience: ADMIN_JWT_AUDIENCE,
      });
      authenticated =
        (payload.role === "SUPER_ADMIN" || payload.role === "ADMIN") &&
        typeof payload.sub === "string";
    } catch {
      authenticated = false;
    }
  }

  if (!authenticated) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.png|apple-icon\\.png|logo_ct\\.webp|.*\\.(?:png|jpg|jpeg|webp|svg|ico)$).*)",
  ],
};
