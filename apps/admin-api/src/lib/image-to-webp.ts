export interface OptimizedImageResult {
  file: File;
  width: number;
  height: number;
}

/**
 * Converts JPG / PNG / BMP / AVIF images into optimized WebP directly in the browser
 * via Canvas API (zero server RAM/CPU, zero extra dependencies) and returns final dimensions
 * so inline <img> tags can embed width/height for Zero CLS.
 */
export async function convertImageToWebpWithMeta(
  file: File,
  maxDimension = 1600,
  quality = 0.88
): Promise<OptimizedImageResult> {
  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    return { file, width: 0, height: 0 };
  }

  try {
    const bitmap = await createImageBitmap(file);
    let { width, height } = bitmap;

    const alreadyCompactWebp =
      file.type === "image/webp" &&
      file.size <= 400 * 1024 &&
      width <= maxDimension &&
      height <= maxDimension;

    if (alreadyCompactWebp) {
      bitmap.close();
      return { file, width, height };
    }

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
      bitmap.close();
      return { file, width, height };
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality)
    );
    if (!blob || blob.size === 0) {
      return { file, width, height };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return {
      file: new File([blob], `${baseName}.webp`, { type: "image/webp" }),
      width,
      height,
    };
  } catch {
    return { file, width: 0, height: 0 };
  }
}

export async function convertImageToWebp(
  file: File,
  maxDimension = 1600,
  quality = 0.9
): Promise<File> {
  const result = await convertImageToWebpWithMeta(file, maxDimension, quality);
  return result.file;
}
