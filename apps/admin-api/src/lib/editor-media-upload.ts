import { convertImageToWebpWithMeta } from "./image-to-webp";
import { extractVideoPoster, validateInlineVideoFile } from "./video-poster";

export interface UploadedInlineImage {
  storageKey: string;
  publicUrl: string;
  width: number;
  height: number;
}

export interface UploadedInlineVideo {
  storageKey: string;
  publicUrl: string;
  posterKey: string;
  posterUrl: string;
}

async function presignAndPut(params: {
  file: File;
  slug: string;
  prefix: string;
  purpose: "image" | "video";
  kind: "IMAGE" | "VIDEO";
  onProgress?: (pct: number) => void;
}): Promise<{ storageKey: string; publicUrl: string }> {
  const presignRes = await fetch("/api/admin/upload/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: params.file.name,
      slug: params.slug || "exhibit",
      prefix: params.prefix,
      purpose: params.purpose,
      sizeBytes: params.file.size,
    }),
  });
  const presign = await presignRes.json().catch(() => null);
  if (!presignRes.ok || !presign?.uploadUrl) {
    throw new Error(presign?.error || "Không thể khởi tạo phiên tải lên R2.");
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", presign.uploadUrl);
    if (presign.headers) {
      for (const [k, v] of Object.entries(
        presign.headers as Record<string, string>
      )) {
        xhr.setRequestHeader(k, v);
      }
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && params.onProgress) {
        params.onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload thất bại (HTTP ${xhr.status}).`));
    };
    xhr.onerror = () =>
      reject(new Error("Lỗi mạng khi tải file lên Cloudflare R2."));
    xhr.send(params.file);
  });

  await fetch("/api/admin/media/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storageKey: presign.storageKey,
      kind: params.kind,
      mimeType:
        params.file.type ||
        (params.kind === "VIDEO" ? "video/mp4" : "image/webp"),
      sizeBytes: params.file.size,
    }),
  });

  return {
    storageKey: presign.storageKey as string,
    publicUrl: presign.publicUrl as string,
  };
}

export async function uploadInlineImage(
  rawFile: File,
  slug: string,
  onProgress?: (pct: number) => void
): Promise<UploadedInlineImage> {
  if (!rawFile.type.startsWith("image/")) {
    throw new Error("File không phải hình ảnh hợp lệ.");
  }
  onProgress?.(5);
  const { file, width, height } = await convertImageToWebpWithMeta(
    rawFile,
    1600,
    0.88
  );
  onProgress?.(18);

  const uploaded = await presignAndPut({
    file,
    slug,
    prefix: "inline",
    purpose: "image",
    kind: "IMAGE",
    onProgress: (p) => onProgress?.(Math.min(99, 18 + Math.round(p * 0.8))),
  });
  onProgress?.(100);

  return {
    ...uploaded,
    width,
    height,
  };
}

export async function uploadInlineVideo(
  rawFile: File,
  slug: string,
  onProgress?: (pct: number) => void
): Promise<UploadedInlineVideo> {
  const err = validateInlineVideoFile(rawFile);
  if (err) throw new Error(err);

  onProgress?.(5);
  const { posterFile } = await extractVideoPoster(rawFile, 1280);
  onProgress?.(14);

  let posterKey = "";
  let posterUrl = "";
  if (posterFile) {
    try {
      const posterUp = await presignAndPut({
        file: posterFile,
        slug,
        prefix: "vposter",
        purpose: "image",
        kind: "IMAGE",
      });
      posterKey = posterUp.storageKey;
      posterUrl = posterUp.publicUrl;
    } catch {
      // Poster is optional; video upload still proceeds smoothly.
    }
  }
  onProgress?.(22);

  const videoUp = await presignAndPut({
    file: rawFile,
    slug,
    prefix: "clip",
    purpose: "video",
    kind: "VIDEO",
    onProgress: (p) => onProgress?.(Math.min(99, 22 + Math.round(p * 0.77))),
  });
  onProgress?.(100);

  return {
    storageKey: videoUp.storageKey,
    publicUrl: videoUp.publicUrl,
    posterKey,
    posterUrl,
  };
}
