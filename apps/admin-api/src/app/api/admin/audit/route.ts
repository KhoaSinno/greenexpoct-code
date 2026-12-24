import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@greenexpo/db";
import { requirePermission } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "audit:read");
  if (!auth.ok) return auth.response;

  const limit = Math.min(
    100,
    Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 50))
  );

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return NextResponse.json({ ok: true, logs });
}
