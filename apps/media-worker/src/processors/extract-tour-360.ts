import fs from "fs/promises";
import os from "os";
import path from "path";
import yauzl from "yauzl";
import { prisma } from "@greenexpo/db";
import {
  downloadToFile,
  sanitizeSlug,
  uploadBuffer,
} from "@greenexpo/storage";

const ALLOWED_EXTENSIONS: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".glb": "model/gltf-binary",
  ".ktx2": "image/ktx2",
};

const MAX_FILES = 25_000; // High-res 16K multi-level 360° tile pyramids
const MAX_TOTAL_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024; // 1 GB safety cap
const UPLOAD_CONCURRENCY = 16;

function isUnsafeZipPath(name: string): boolean {
  if (!name) return true;
  if (name.startsWith("/") || name.startsWith("\\")) return true;
  if (/^[a-zA-Z]:/.test(name)) return true;
  if (name.includes("\0")) return true;
  return name.split("/").some((p) => p === "..");
}

function readStreamToBuffer(stream: NodeJS.ReadableStream, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    stream.on("data", (chunk: Buffer) => {
      total += chunk.byteLength;
      if (total > maxBytes) {
        reject(new Error("Single zip entry exceeds safety size limit."));
        return;
      }
      chunks.push(chunk);
    });
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
}

/**
 * Streams a 360° HTML5 tour .zip package from R2 to worker disk, validates Zip-Slip &
 * Zip-Bomb limits, and uploads all multi-res tiles to immutable CDN prefix without
 * ever buffering the whole archive in RAM.
 */
export async function processExtractTour360Job(params: {
  jobId: string;
  tourSceneId: string;
  sourceKey: string;
  onProgress: (pct: number) => Promise<void>;
}) {
  const tour = await prisma.tourScene.findUnique({
    where: { id: params.tourSceneId },
    select: { id: true, slug: true, tourStoragePrefix: true },
  });
  if (!tour) throw new Error(`TourScene not found: ${params.tourSceneId}`);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ctge-tour-"));
  const zipPath = path.join(tmpDir, "package.zip");

  try {
    await params.onProgress(5);
    await downloadToFile(params.sourceKey, zipPath);
    await params.onProgress(15);

    // 1. Pass 1: inspect zip central directory without decompressing
    const entries: { rawName: string; relPath: string; contentType: string; size: number }[] = [];
    let totalUncompressed = 0;

    await new Promise<void>((resolve, reject) => {
      yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
        if (err || !zipfile) return reject(err || new Error("Cannot open zip."));
        zipfile.readEntry();
        zipfile.on("entry", (entry: yauzl.Entry) => {
          const normalized = entry.fileName.replace(/\\/g, "/");
          if (
            normalized.endsWith("/") ||
            normalized.startsWith("__MACOSX/") ||
            normalized.endsWith("/.DS_Store") ||
            normalized === ".DS_Store"
          ) {
            zipfile.readEntry();
            return;
          }

          if (isUnsafeZipPath(normalized)) {
            zipfile.close();
            return reject(new Error(`Zip-Slip blocked: ${normalized}`));
          }

          const ext = path.extname(normalized).toLowerCase();
          const contentType = ALLOWED_EXTENSIONS[ext];
          if (!contentType) {
            zipfile.close();
            return reject(new Error(`Disallowed file extension in 360° zip: ${ext || normalized}`));
          }

          if (entries.length >= MAX_FILES) {
            zipfile.close();
            return reject(new Error(`Archive exceeds ${MAX_FILES} files limit.`));
          }

          totalUncompressed += entry.uncompressedSize;
          if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED_BYTES) {
            zipfile.close();
            return reject(new Error("Uncompressed 360° package exceeds 1 GB safety limit."));
          }

          entries.push({
            rawName: entry.fileName,
            relPath: normalized,
            contentType,
            size: entry.uncompressedSize,
          });
          zipfile.readEntry();
        });
        zipfile.on("end", () => resolve());
        zipfile.on("error", reject);
      });
    });

    if (entries.length === 0) {
      throw new Error("360° zip archive contains no valid files.");
    }

    // Strip redundant top-level folder wrapper if present
    const firstSegments = new Set(
      entries.map((e) => {
        const idx = e.relPath.indexOf("/");
        return idx === -1 ? "" : e.relPath.slice(0, idx);
      })
    );
    if (firstSegments.size === 1) {
      const only = Array.from(firstSegments)[0];
      if (only) {
        for (const e of entries) {
          e.relPath = e.relPath.slice(only.length + 1);
        }
      }
    }

    const indexEntry =
      entries.find((e) => e.relPath.toLowerCase() === "index.html") ||
      entries.find((e) => e.relPath.toLowerCase().endsWith("/index.html"));
    if (!indexEntry) {
      throw new Error("Missing index.html in 360° HTML5 tour archive.");
    }

    const safeSlug = sanitizeSlug(tour.slug);
    const tourStoragePrefix = `public/tours/${safeSlug}/v${Date.now()}`;
    const entryMetaByRaw = new Map(entries.map((e) => [e.rawName, e]));

    // 2. Pass 2: stream-extract each entry and upload with bounded concurrency
    let uploadedCount = 0;
    let actualTotalBytes = 0;
    const inFlight = new Set<Promise<void>>();

    await new Promise<void>((resolve, reject) => {
      yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
        if (err || !zipfile) return reject(err || new Error("Cannot reopen zip."));

        const next = () => {
          if (inFlight.size < UPLOAD_CONCURRENCY) {
            zipfile.readEntry();
          }
        };

        zipfile.on("entry", (entry: yauzl.Entry) => {
          const meta = entryMetaByRaw.get(entry.fileName);
          if (!meta) {
            next();
            return;
          }

          zipfile.openReadStream(entry, (streamErr, readStream) => {
            if (streamErr || !readStream) {
              zipfile.close();
              return reject(streamErr || new Error("Failed to read zip entry stream."));
            }

            const task = (async () => {
              const buf = await readStreamToBuffer(readStream, 100 * 1024 * 1024);
              actualTotalBytes += buf.byteLength;
              const isMutableDoc =
                meta.relPath.toLowerCase().endsWith(".html") ||
                meta.relPath.toLowerCase().endsWith(".xml");

              await uploadBuffer({
                storageKey: `${tourStoragePrefix}/${meta.relPath}`,
                buffer: buf,
                contentType: meta.contentType,
                cacheControl: isMutableDoc
                  ? "public, max-age=300, must-revalidate"
                  : "public, max-age=31536000, immutable",
              });

              uploadedCount += 1;
              if (uploadedCount % 200 === 0 || uploadedCount === entries.length) {
                const pct = 15 + Math.floor((uploadedCount / entries.length) * 75);
                await params.onProgress(Math.min(pct, 90));
              }
            })()
              .catch((uploadErr) => {
                zipfile.close();
                reject(uploadErr);
              })
              .finally(() => {
                inFlight.delete(task);
                next();
              });

            inFlight.add(task);
            next();
          });
        });

        zipfile.on("end", () => {
          Promise.all(Array.from(inFlight))
            .then(() => resolve())
            .catch(reject);
        });
        zipfile.on("error", reject);
        next();
      });
    });

    const tourEntryKey = `${tourStoragePrefix}/${indexEntry.relPath}`;

    // 3. Commit atomically to PostgreSQL
    await prisma.$transaction(async (tx) => {
      if (tour.tourStoragePrefix) {
        await tx.mediaAsset.updateMany({
          where: { storageKey: tour.tourStoragePrefix },
          data: { status: "ORPHAN" },
        });
      }

      await tx.mediaAsset.upsert({
        where: { storageKey: tourStoragePrefix },
        update: { sizeBytes: BigInt(actualTotalBytes), status: "ACTIVE" },
        create: {
          storageKey: tourStoragePrefix,
          kind: "TOUR_ZIP",
          mimeType: "application/zip",
          sizeBytes: BigInt(actualTotalBytes),
          status: "ACTIVE",
        },
      });

      await tx.tourScene.update({
        where: { id: tour.id },
        data: {
          tourSourceType: "ZIP_PACKAGE",
          tourEntryKey,
          tourStoragePrefix,
        },
      });
    });

    await params.onProgress(100);
    return {
      tourStoragePrefix,
      tourEntryKey,
      fileCount: uploadedCount,
      totalBytes: actualTotalBytes,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
