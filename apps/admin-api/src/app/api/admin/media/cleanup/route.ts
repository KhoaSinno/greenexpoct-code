import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@greenexpo/db";
import { deletePrefix, deleteStoredObject } from "@greenexpo/storage";
import { requirePermission, writeAuditLog } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "media:cleanup");
  if (!auth.ok) return auth.response;

  const orphans = await prisma.mediaAsset.findMany({
    where: { status: "ORPHAN" },
    take: 100,
  });

  let deletedObjects = 0;
  let freedBytes = 0;

  for (const item of orphans) {
    try {
      if (item.kind === "TOUR_ZIP") {
        await deletePrefix(item.storageKey);
      } else {
        await deleteStoredObject(item.storageKey);
      }
      await prisma.mediaAsset.delete({ where: { id: item.id } });
      deletedObjects += 1;
      freedBytes += Number(item.sizeBytes);
    } catch (err) {
      console.error(`[Media Cleanup] Failed to remove ${item.storageKey}:`, err);
    }
  }

  await writeAuditLog({
    req,
    session: auth.session,
    action: "CLEANUP_ORPHAN_MEDIA",
    entityType: "MediaAsset",
    detail: { deletedObjects, freedBytes },
  });

  return NextResponse.json({
    ok: true,
    deletedObjects,
    freedBytes,
  });
}
