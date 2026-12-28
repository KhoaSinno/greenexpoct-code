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

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "users:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const target = await prisma.adminUser.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json(
      { error: "Không tìm thấy tài khoản." },
      { status: 404 }
    );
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
      { error: "Không thể xóa tài khoản SUPER_ADMIN hoặc chính bạn." },
      { status: 403 }
    );
  }

  // Relational integrity check: block delete if account has audit logs or created child admins
  const [auditCount, createdUsersCount] = await Promise.all([
    prisma.auditLog.count({ where: { adminUserId: id } }),
    prisma.adminUser.count({ where: { createdById: id } }),
  ]);

  if (auditCount > 0 || createdUsersCount > 0) {
    const reasons: string[] = [];
    if (auditCount > 0) reasons.push(`${auditCount} lịch sử thao tác`);
    if (createdUsersCount > 0)
      reasons.push(`${createdUsersCount} tài khoản con đã tạo`);
    return NextResponse.json(
      {
        error: `Không thể xóa vì tài khoản này đang liên kết với ${reasons.join(" và ")}. Hãy dùng nút "Khóa ngay" để thu hồi quyền truy cập mà vẫn giữ toàn vẹn dữ liệu.`,
      },
      { status: 409 }
    );
  }

  await prisma.adminUser.delete({ where: { id } });
  await setAdminTokenVersion(id, target.tokenVersion + 100, false);

  await writeAuditLog({
    req,
    session: auth.session,
    action: "DELETE_ADMIN_USER",
    entityType: "AdminUser",
    entityId: id,
    detail: { deletedEmail: target.email },
  });

  return NextResponse.json({ ok: true });
}
