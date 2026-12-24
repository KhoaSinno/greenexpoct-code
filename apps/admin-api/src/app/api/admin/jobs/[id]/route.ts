import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@greenexpo/db";
import { requirePermission } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "media:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const job = await prisma.mediaJob.findUnique({ where: { id } });
  if (!job) {
    return NextResponse.json({ error: "Không tìm thấy tiến trình xử lý." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, job });
}
