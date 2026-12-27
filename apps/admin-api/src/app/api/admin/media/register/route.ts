import { NextRequest, NextResponse } from "next/server";
import { RegisterMediaAssetSchema } from "@greenexpo/contracts/schemas";
import { prisma } from "@greenexpo/db";
import { normalizeStorageKey, resolveMediaUrl } from "@greenexpo/storage";
import { requirePermission } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "media:upload");
  if (!auth.ok) return auth.response;

  const parsed = RegisterMediaAssetSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Thông tin MediaAsset không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  let safeKey: string;
  try {
    safeKey = normalizeStorageKey(parsed.data.storageKey);
  } catch {
    return NextResponse.json({ error: "Storage key không hợp lệ." }, { status: 400 });
  }

  const asset = await prisma.mediaAsset.upsert({
    where: { storageKey: safeKey },
    update: {
      kind: parsed.data.kind,
      mimeType: parsed.data.mimeType,
      sizeBytes: BigInt(parsed.data.sizeBytes),
      status: "ACTIVE",
    },
    create: {
      storageKey: safeKey,
      kind: parsed.data.kind,
      mimeType: parsed.data.mimeType,
      sizeBytes: BigInt(parsed.data.sizeBytes),
      status: "ACTIVE",
    },
  });

  return NextResponse.json({
    ok: true,
    asset: {
      id: asset.id,
      storageKey: asset.storageKey,
      publicUrl: resolveMediaUrl(asset.storageKey),
      kind: asset.kind,
      sizeBytes: Number(asset.sizeBytes),
      status: asset.status,
    },
  });
}
