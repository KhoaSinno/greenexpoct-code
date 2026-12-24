import { NextRequest, NextResponse } from "next/server";
import { LoginSchema } from "@greenexpo/contracts/schemas";
import { checkDistributedRateLimit } from "@greenexpo/db/redis";
import {
  attachAdminSessionCookie,
  authenticateAdmin,
  getClientIp,
  signAdminToken,
  verifyCsrf,
  writeAuditLog,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  if (!verifyCsrf(req)) {
    return NextResponse.json({ error: "CSRF validation failed." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = await checkDistributedRateLimit({
    bucket: "admin-login",
    identifier: ip,
    maxRequests: 5,
    windowSeconds: 15 * 60,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau ${rl.retryAfterSeconds} giây.`,
      },
      { status: 429 }
    );
  }

  const parsed = LoginSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Email hoặc mật khẩu không hợp lệ." },
      { status: 400 }
    );
  }

  const user = await authenticateAdmin(parsed.data.email, parsed.data.password);
  if (!user) {
    await writeAuditLog({
      req,
      action: "LOGIN_FAILED",
      entityType: "AdminUser",
      detail: { email: parsed.data.email },
    });
    return NextResponse.json(
      { error: "Thông tin đăng nhập không chính xác hoặc tài khoản đã bị khóa." },
      { status: 401 }
    );
  }

  const token = await signAdminToken(user);
  const res = NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    },
  });
  attachAdminSessionCookie(res, token);

  await writeAuditLog({
    req,
    session: {
      sub: user.id,
      email: user.email,
      role: user.role,
      ver: user.tokenVersion,
      aud: "ctge-admin-plane",
    },
    action: "LOGIN_SUCCESS",
    entityType: "AdminUser",
    entityId: user.id,
  });

  return res;
}
