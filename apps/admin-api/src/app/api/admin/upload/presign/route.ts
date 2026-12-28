import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { PresignUploadSchema } from "@greenexpo/contracts/schemas";
import {
  buildStorageKey,
  createUploadPresign,
  type StorageFolder,
} from "@greenexpo/storage";
import { requirePermission } from "@/lib/auth";

const EXTENSION_RULES: Record<
  string,
  { folder: StorageFolder; contentType: string; maxMB: number }
> = {
  ".glb": { folder: "public/models", contentType: "model/gltf-binary", maxMB: 250 },
  ".usdz": { folder: "public/models", contentType: "model/vnd.usdz+zip", maxMB: 250 },
  ".fbx": { folder: "raw/3d", contentType: "application/octet-stream", maxMB: 300 },
  ".obj": { folder: "raw/3d", contentType: "text/plain", maxMB: 300 },
  ".zip": { folder: "raw/tours", contentType: "application/zip", maxMB: 800 },
  ".jpg": { folder: "public/images", contentType: "image/jpeg", maxMB: 20 },
  ".jpeg": { folder: "public/images", contentType: "image/jpeg", maxMB: 20 },
  ".png": { folder: "public/images", contentType: "image/png", maxMB: 20 },
  ".webp": { folder: "public/images", contentType: "image/webp", maxMB: 20 },
  ".avif": { folder: "public/images", contentType: "image/avif", maxMB: 20 },
  ".mp4": { folder: "public/videos", contentType: "video/mp4", maxMB: 50 },
  ".webm": { folder: "public/videos", contentType: "video/webm", maxMB: 50 },
  ".mp3": { folder: "public/audio", contentType: "audio/mpeg", maxMB: 30 },
};

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "media:upload");
  if (!auth.ok) return auth.response;

  const parsed = PresignUploadSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Thông số upload không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const ext = path.extname(parsed.data.fileName).toLowerCase();
  const rule = EXTENSION_RULES[ext];
  if (!rule) {
    return NextResponse.json(
      { error: `Định dạng ${ext || "(trống)"} không được phép tải lên.` },
      { status: 400 }
    );
  }

  if (parsed.data.sizeBytes > rule.maxMB * 1024 * 1024) {
    return NextResponse.json(
      { error: `Dung lượng vượt giới hạn tối đa ${rule.maxMB} MB.` },
      { status: 400 }
    );
  }

  const folder: StorageFolder =
    parsed.data.purpose === "raw-3d" && ext === ".zip"
      ? "raw/3d"
      : rule.folder;

  const storageKey = buildStorageKey({
    folder,
    slug: parsed.data.slug,
    fileName: parsed.data.fileName,
    prefix: parsed.data.prefix,
  });

  const presign = await createUploadPresign({
    storageKey,
    contentType: rule.contentType,
    contentLength: parsed.data.sizeBytes,
  });

  return NextResponse.json({ ok: true, ...presign });
}
