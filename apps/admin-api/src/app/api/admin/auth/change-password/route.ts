import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ChangeOwnPasswordSchema } from "@greenexpo/contracts/schemas";
import { prisma } from "@greenexpo/db";
import { checkDistributedRateLimit, setAdminTokenVersion } from "@greenexpo/db/redis";
import {
  attachAdminSessionCookie,
  getAdminSession,
  getClientIp,
  signAdminToken,
  verifyCsrf,
  writeAuditLog,
} from "@/lib/auth";
import type { AdminRole } from "@greenexpo/contracts/rbac";

export async function POST(req: NextRequest) {
  if (!verifyCsrf(req)) {
    return NextResponse.json({ error: "CSRF validation failed." }, { status: 403 });
  }

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkDistributedRateLimit({
    bucket: "admin-change-password",
    identifier: `${session.sub}:${getClientIp(req)}`,
    maxRequests: 5,
    windowSeconds: 15 * 60,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Quá nhiều lần thử đổi mật khẩu. Vui lòng thử lại sau ${rl.retryAfterSeconds} giây.`,
      },
      { status: 429 }
    );
  }

  const parsed = ChangeOwnPasswordSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message || "Dữ liệu đổi mật khẩu không hợp lệ.",
      },
      { status: 400 }
    );
  }

  const user = await prisma.adminUser.findUnique({ where: { id: session.sub } });
  if (!user || !user.isActive) {
    return NextResponse.json({ error: "Tài khoản không hợp lệ." }, { status: 401 });
  }

  const validCurrent = await bcrypt.compare(
    parsed.data.currentPassword,
    user.passwordHash
  );
  if (!validCurrent) {
    return NextResponse.json(
      { error: "Mật khẩu hiện tại không chính xác." },
      { status: 400 }
    );
  }

  const nextHash = await bcrypt.hash(parsed.data.newPassword, 12);
  const updated = await prisma.adminUser.update({
    where: { id: user.id },
    data: {
      passwordHash: nextHash,
      tokenVersion: { increment: 1 },
    },
  });

  await setAdminTokenVersion(updated.id, updated.tokenVersion, updated.isActive);

  const newToken = await signAdminToken({
    id: updated.id,
    email: updated.email,
    role: updated.role as AdminRole,
    tokenVersion: updated.tokenVersion,
  });

  const res = NextResponse.json({ ok: true });
  attachAdminSessionCookie(res, newToken);

  await writeAuditLog({
    req,
    session,
    action: "CHANGE_OWN_PASSWORD",
    entityType: "AdminUser",
    entityId: updated.id,
  });

  return res;
}
