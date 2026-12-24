import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { CreateAdminUserSchema } from "@greenexpo/contracts/schemas";
import { prisma } from "@greenexpo/db";
import { requirePermission, writeAuditLog } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "users:read");
  if (!auth.ok) return auth.response;

  const users = await prisma.adminUser.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ ok: true, users });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "users:manage");
  if (!auth.ok) return auth.response;

  const parsed = CreateAdminUserSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu tài khoản không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const exists = await prisma.adminUser.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json(
      { error: "Email này đã tồn tại trong hệ thống." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const created = await prisma.adminUser.create({
    data: {
      email,
      fullName: parsed.data.fullName,
      passwordHash,
      role: "ADMIN",
      isActive: true,
      createdById: auth.session.sub,
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "CREATE_ADMIN_USER",
    entityType: "AdminUser",
    entityId: created.id,
    detail: { email: created.email, role: created.role },
  });

  return NextResponse.json({ ok: true, user: created }, { status: 201 });
}
