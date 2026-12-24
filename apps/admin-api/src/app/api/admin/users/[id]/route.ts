import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { canManageUser, type AdminRole } from "@greenexpo/contracts/rbac";
import { UpdateAdminUserSchema } from "@greenexpo/contracts/schemas";
import { prisma } from "@greenexpo/db";
import { setAdminTokenVersion } from "@greenexpo/db/redis";
import { requirePermission, writeAuditLog } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "users:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const target = await prisma.adminUser.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Không tìm thấy tài khoản." }, { status: 404 });
  }

  if (
    !canManageUser({
      actorId: auth.session.sub,
      actorRole: auth.session.role,
      targetId: target.id,
      targetRole: target.role as AdminRole,
    })
  ) {
    return NextResponse.json(
      { error: "Không thể chỉnh sửa tài khoản SUPER_ADMIN hoặc chính mình." },
      { status: 403 }
    );
  }

  const parsed = UpdateAdminUserSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu cập nhật không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const revokeSession =
    parsed.data.isActive === false || Boolean(parsed.data.password);

  const updated = await prisma.adminUser.update({
    where: { id },
    data: {
      fullName: parsed.data.fullName ?? undefined,
      isActive: parsed.data.isActive ?? undefined,
      passwordHash: parsed.data.password
        ? await bcrypt.hash(parsed.data.password, 12)
        : undefined,
      tokenVersion: revokeSession ? { increment: 1 } : undefined,
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      tokenVersion: true,
    },
  });

  // Immediately propagate revocation to Redis so active sessions stop instantly
  await setAdminTokenVersion(updated.id, updated.tokenVersion, updated.isActive);

  await writeAuditLog({
    req,
    session: auth.session,
    action: "UPDATE_ADMIN_USER",
    entityType: "AdminUser",
    entityId: updated.id,
    detail: {
      isActive: updated.isActive,
      passwordReset: Boolean(parsed.data.password),
    },
  });

  return NextResponse.json({ ok: true, user: updated });
}
