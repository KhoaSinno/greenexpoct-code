export const MAX_INLINE_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export interface ExtractedVideoPoster {
  posterFile: File | null;
  width: number;
  height: number;
  duration: number;
}

export function validateInlineVideoFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const validExt = lower.endsWith(".mp4") || lower.endsWith(".webm");
  const validMime =
    file.type === "video/mp4" ||
    file.type === "video/webm" ||
    (!file.type && validExt);

  if (!validExt || !validMime) {
    return "Chỉ hỗ trợ video định dạng .mp4 hoặc .webm.";
  }
  if (file.size > MAX_INLINE_VIDEO_BYTES) {
    return "Dung lượng video vượt quá giới hạn 50 MB. Với video dài hơn, hãy dùng tính năng Nhúng YouTube / Vimeo.";
  }
  return null;
}

/**
 * Extracts a crisp WebP poster frame from a local MP4/WebM File in the browser
 * so public <video preload="none" poster="..."> downloads 0 bytes until Play.
 */
export async function extractVideoPoster(
  file: File,
  maxDimension = 1280
): Promise<ExtractedVideoPoster> {
  if (typeof window === "undefined") {
    return { posterFile: null, width: 0, height: 0, duration: 0 };
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.crossOrigin = "anonymous";

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Timed out reading video metadata")),
        8000
      );
      video.onloadedmetadata = () => {
        clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timeout);
        reject(new Error("Video metadata error"));
      };
      video.src = objectUrl;
    });

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const seekTarget = duration > 0 ? Math.min(0.6, duration / 4) : 0;

    await new Promise<void>((resolve) => {
      const timeout = setTimeout(() => resolve(), 5000);
      video.onseeked = () => {
        clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timeout);
        resolve();
      };
      try {
        video.currentTime = seekTarget;
      } catch {
        clearTimeout(timeout);
        resolve();
      }
    });

    let width = video.videoWidth || 1280;
    let height = video.videoHeight || 720;

    if (width > maxDimension || height > maxDimension) {
      const scale = maxDimension / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { posterFile: null, width, height, duration };
    }

    ctx.drawImage(video, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.85)
    );
    if (!blob || blob.size === 0) {
      return { posterFile: null, width, height, duration };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "video";
    return {
      posterFile: new File([blob], `${baseName}-poster.webp`, {
        type: "image/webp",
      }),
      width,
      height,
      duration,
    };
  } catch {
    return { posterFile: null, width: 0, height: 0, duration: 0 };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
