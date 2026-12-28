import path from "path";
import fs from "fs/promises";
import { createReadStream, createWriteStream } from "fs";
import { pipeline } from "stream/promises";
import { Readable } from "stream";
import crypto from "crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type StorageDriver = "r2" | "local";

export type StorageFolder =
  | "public/models"
  | "public/images"
  | "public/videos"
  | "public/audio"
  | "public/tours"
  | "raw/3d"
  | "raw/tours";

export interface PresignResult {
  driver: StorageDriver;
  uploadUrl: string;
  method: "PUT";
  storageKey: string;
  publicUrl: string;
  headers: Record<string, string>;
  expiresInSeconds: number;
}

const DEFAULT_LOCAL_ROOT =
  process.env.LOCAL_STORAGE_ROOT ||
  path.join(process.cwd(), "public", "uploads");

let cachedS3Client: S3Client | null = null;

export function getActiveStorageDriver(): StorageDriver {
  const configured = (process.env.STORAGE_DRIVER || "local").toLowerCase();
  if (
    configured === "r2" &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET_NAME &&
    (process.env.R2_ENDPOINT || process.env.R2_ACCOUNT_ID)
  ) {
    return "r2";
  }
  return "local";
}

function getS3Client(): S3Client {
  if (cachedS3Client) return cachedS3Client;
  const endpoint =
    process.env.R2_ENDPOINT ||
    `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;

  cachedS3Client = new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
  return cachedS3Client;
}

export function normalizeStorageKey(raw: string): string {
  const normalized = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0")) {
    throw new Error("Invalid storage key.");
  }
  return normalized;
}

export function sanitizeSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 64) || "asset"
  );
}

/**
 * Resolves a stored relative storageKey into a public CDN URL at read time.
 * External https:// URLs and static /images/ paths pass through unchanged.
 */
export function resolveMediaUrl(keyOrUrl: string): string {
  if (!keyOrUrl) return "";
  if (
    keyOrUrl.startsWith("http://") ||
    keyOrUrl.startsWith("https://") ||
    keyOrUrl.startsWith("/images/") ||
    keyOrUrl.startsWith("/models/") ||
    keyOrUrl.startsWith("/uploads/")
  ) {
    return keyOrUrl;
  }

  const normalized = keyOrUrl.replace(/\\/g, "/").replace(/^\/+/, "");
  const cdnBase = (
    process.env.MEDIA_CDN_BASE_URL ||
    process.env.R2_PUBLIC_URL ||
    ""
  ).replace(/\/+$/, "");

  if (cdnBase) {
    return `${cdnBase}/${normalized}`;
  }
  return `/uploads/${normalized}`;
}

export function buildStorageKey(params: {
  folder: StorageFolder;
  slug: string;
  fileName: string;
  prefix?: string;
}): string {
  const safeSlug = sanitizeSlug(params.slug);
  const ext = path
    .extname(params.fileName)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, "");
  const shortHash = crypto.randomBytes(4).toString("hex");
  const tag = params.prefix ? `${sanitizeSlug(params.prefix)}-` : "";
  return `${params.folder}/${safeSlug}/${tag}${shortHash}${ext}`;
}

/**
 * Generates a ContentLength-locked presigned PUT URL so uploads bypass the web server RAM.
 */
export async function createUploadPresign(params: {
  storageKey: string;
  contentType: string;
  contentLength: number;
  expiresInSeconds?: number;
}): Promise<PresignResult> {
  const key = normalizeStorageKey(params.storageKey);
  const expiresIn = params.expiresInSeconds ?? 600;
  const driver = getActiveStorageDriver();

  if (driver === "r2") {
    const client = getS3Client();
    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
      ContentType: params.contentType,
      ContentLength: params.contentLength,
      CacheControl: key.startsWith("raw/")
        ? "private, no-store"
        : "public, max-age=31536000, immutable",
    });

    const uploadUrl = await getSignedUrl(client, command, { expiresIn });
    return {
      driver: "r2",
      uploadUrl,
      method: "PUT",
      storageKey: key,
      publicUrl: resolveMediaUrl(key),
      headers: {
        "Content-Type": params.contentType,
      },
      expiresInSeconds: expiresIn,
    };
  }

  const encodedKey = encodeURIComponent(key);
  return {
    driver: "local",
    uploadUrl: `/api/admin/upload/local?key=${encodedKey}`,
    method: "PUT",
    storageKey: key,
    publicUrl: `/uploads/${key}`,
    headers: {
      "Content-Type": params.contentType,
    },
    expiresInSeconds: expiresIn,
  };
}

export async function writeLocalUpload(
  storageKey: string,
  buffer: Buffer
): Promise<string> {
  const normalized = normalizeStorageKey(storageKey);
  const root = path.resolve(/*turbopackIgnore: true*/ DEFAULT_LOCAL_ROOT);
  const destPath = path.resolve(root, normalized);
  if (!destPath.startsWith(root + path.sep) && destPath !== root) {
    throw new Error("Storage path escapes upload root.");
  }
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, buffer);
  return `/uploads/${normalized}`;
}

export async function uploadBuffer(params: {
  storageKey: string;
  buffer: Buffer;
  contentType: string;
  cacheControl?: string;
}): Promise<string> {
  const normalized = normalizeStorageKey(params.storageKey);
  const driver = getActiveStorageDriver();

  if (driver === "r2") {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME!,
        Key: normalized,
        Body: params.buffer,
        ContentType: params.contentType,
        CacheControl:
          params.cacheControl || "public, max-age=31536000, immutable",
      })
    );
    return resolveMediaUrl(normalized);
  }

  return writeLocalUpload(normalized, params.buffer);
}

/**
 * Streams a file directly from disk to R2 or Local Storage without loading large 3D files into RAM.
 */
export async function uploadFileFromPath(params: {
  storageKey: string;
  filePath: string;
  contentType: string;
  cacheControl?: string;
}): Promise<{ publicUrl: string; sizeBytes: number }> {
  const normalized = normalizeStorageKey(params.storageKey);
  const stat = await fs.stat(params.filePath);
  const driver = getActiveStorageDriver();

  if (driver === "r2") {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME!,
        Key: normalized,
        Body: createReadStream(params.filePath),
        ContentLength: stat.size,
        ContentType: params.contentType,
        CacheControl:
          params.cacheControl || "public, max-age=31536000, immutable",
      })
    );
    return { publicUrl: resolveMediaUrl(normalized), sizeBytes: stat.size };
  }

  const root = path.resolve(/*turbopackIgnore: true*/ DEFAULT_LOCAL_ROOT);
  const destPath = path.resolve(root, normalized);
  if (!destPath.startsWith(root + path.sep)) {
    throw new Error("Storage path escapes upload root.");
  }
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.copyFile(params.filePath, destPath);
  return { publicUrl: `/uploads/${normalized}`, sizeBytes: stat.size };
}

/**
 * Streams an object from R2 or Local Storage to a local temp file (zero RAM spike for 500MB ZIPs/3D).
 */
export async function downloadToFile(
  storageKey: string,
  destPath: string
): Promise<void> {
  const normalized = normalizeStorageKey(storageKey);
  const driver = getActiveStorageDriver();

  if (driver === "r2") {
    const client = getS3Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME!,
        Key: normalized,
      })
    );
    if (!res.Body) throw new Error(`Empty R2 object body: ${normalized}`);
    await fs.mkdir(path.dirname(destPath), { recursive: true });
    const bodyStream = res.Body as Readable;
    await pipeline(bodyStream, createWriteStream(destPath));
    return;
  }

  const root = path.resolve(/*turbopackIgnore: true*/ DEFAULT_LOCAL_ROOT);
  const localPath = path.resolve(root, normalized);
  if (!localPath.startsWith(root + path.sep)) {
    throw new Error("Invalid local source path.");
  }
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.copyFile(localPath, destPath);
}

export async function deleteStoredObject(storageKey: string): Promise<void> {
  let normalized: string;
  try {
    normalized = normalizeStorageKey(storageKey);
  } catch {
    return;
  }

  const driver = getActiveStorageDriver();
  if (driver === "r2") {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME!,
        Key: normalized,
      })
    );
    return;
  }

  const root = path.resolve(/*turbopackIgnore: true*/ DEFAULT_LOCAL_ROOT);
  const destPath = path.resolve(root, normalized);
  if (!destPath.startsWith(root + path.sep)) return;
  await fs.unlink(destPath).catch(() => {});
}

export async function deletePrefix(prefix: string): Promise<number> {
  let normalized: string;
  try {
    normalized = normalizeStorageKey(prefix).replace(/\/+$/, "");
  } catch {
    return 0;
  }

  const driver = getActiveStorageDriver();
  if (driver === "r2") {
    const client = getS3Client();
    const bucket = process.env.R2_BUCKET_NAME!;
    const keyPrefix = `${normalized}/`;
    let deletedCount = 0;
    let continuationToken: string | undefined;

    do {
      const list = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: keyPrefix,
          ContinuationToken: continuationToken,
        })
      );

      const objects = (list.Contents ?? [])
        .map((item) => item.Key)
        .filter((k): k is string => Boolean(k))
        .map((Key) => ({ Key }));

      if (objects.length > 0) {
        await client.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: { Objects: objects, Quiet: true },
          })
        );
        deletedCount += objects.length;
      }

      continuationToken = list.IsTruncated
        ? list.NextContinuationToken
        : undefined;
    } while (continuationToken);

    return deletedCount;
  }

  const root = path.resolve(/*turbopackIgnore: true*/ DEFAULT_LOCAL_ROOT);
  const destDir = path.resolve(root, normalized);
  if (!destDir.startsWith(root + path.sep) || destDir === root) return 0;
  await fs.rm(destDir, { recursive: true, force: true }).catch(() => {});
  return 1;
}
