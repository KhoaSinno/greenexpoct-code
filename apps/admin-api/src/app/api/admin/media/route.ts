import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@greenexpo/db";
import { resolveMediaUrl } from "@greenexpo/storage";
import { requirePermission } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "media:read");
  if (!auth.ok) return auth.response;

  const statusParam = req.nextUrl.searchParams.get("status");
  const where =
    statusParam === "ACTIVE" || statusParam === "ORPHAN"
      ? { status: statusParam as "ACTIVE" | "ORPHAN" }
      : {};

  const [rows, totals] = await Promise.all([
    prisma.mediaAsset.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.mediaAsset.groupBy({
      by: ["status"],
      _count: { id: true },
      _sum: { sizeBytes: true },
    }),
  ]);

  const summary = {
    activeCount: 0,
    activeBytes: 0,
    orphanCount: 0,
    orphanBytes: 0,
  };
  for (const t of totals) {
    if (t.status === "ACTIVE") {
      summary.activeCount = t._count.id;
      summary.activeBytes = Number(t._sum.sizeBytes ?? 0);
    } else if (t.status === "ORPHAN") {
      summary.orphanCount = t._count.id;
      summary.orphanBytes = Number(t._sum.sizeBytes ?? 0);
    }
  }

  return NextResponse.json({
    ok: true,
    summary,
    assets: rows.map((r) => ({
      id: r.id,
      storageKey: r.storageKey,
      publicUrl: resolveMediaUrl(r.storageKey),
      kind: r.kind,
      mimeType: r.mimeType,
      sizeBytes: Number(r.sizeBytes),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}
