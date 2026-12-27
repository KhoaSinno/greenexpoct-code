"use client";

import { useRef, useState } from "react";
import { UploadCloud, CheckCircle2, AlertCircle, Loader2, Image as ImageIcon } from "lucide-react";
import { convertImageToWebp } from "@/lib/image-to-webp";

export interface UploadedFileResult {
  storageKey: string;
  publicUrl: string;
  sizeBytes: number;
  fileName: string;
}

interface DirectR2UploaderProps {
  label: string;
  accept: string;
  purpose: "model" | "raw-3d" | "tour-zip" | "image" | "audio";
  mediaKind:
    | "GLB_MASTER"
    | "GLB_MOBILE"
    | "USDZ"
    | "IMAGE"
    | "TOUR_ZIP"
    | "TTS_AUDIO"
    | "RAW_3D";
  slug: string;
  prefix?: string;
  autoWebp?: boolean;
  previewUrl?: string;
  onUploaded: (result: UploadedFileResult) => void;
}

export function DirectR2Uploader({
  label,
  accept,
  purpose,
  mediaKind,
  slug,
  prefix,
  autoWebp = false,
  previewUrl,
  onUploaded,
}: DirectR2UploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number>(0);
  const [status, setStatus] = useState<
    "idle" | "converting" | "uploading" | "done" | "error"
  >("idle");
  const [error, setError] = useState<string>("");
  const [lastFile, setLastFile] = useState<string>("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    e.target.value = "";

    setError("");
    setProgress(0);

    let file = rawFile;
    if (autoWebp && purpose === "image") {
      setStatus("converting");
      file = await convertImageToWebp(rawFile);
    }

    setStatus("uploading");
    setLastFile(file.name);

    try {
      const presignRes = await fetch("/api/admin/upload/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          slug: slug || "asset",
          prefix,
          purpose,
          sizeBytes: file.size,
        }),
      });
      const presign = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presign.error || "Không thể tạo liên kết tải lên.");
      }

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", presign.uploadUrl);
        if (presign.headers?.["Content-Type"]) {
          xhr.setRequestHeader("Content-Type", presign.headers["Content-Type"]);
        }
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            setProgress(100);
            resolve();
          } else {
            reject(new Error(`Tải lên thất bại (HTTP ${xhr.status}).`));
          }
        };
        xhr.onerror = () => reject(new Error("Lỗi kết nối khi tải file lên."));
        xhr.send(file);
      });

      await fetch("/api/admin/media/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storageKey: presign.storageKey,
          kind: mediaKind,
          mimeType:
            presign.headers?.["Content-Type"] ||
            file.type ||
            "application/octet-stream",
          sizeBytes: file.size,
        }),
      }).catch(() => {});

      setStatus("done");
      onUploaded({
        storageKey: presign.storageKey,
        publicUrl: presign.publicUrl,
        sizeBytes: file.size,
        fileName: file.name,
      });
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Tải lên thất bại.");
    }
  }

  const busy = status === "converting" || status === "uploading";

  return (
    <div className="rounded-xl border border-dashed border-[#dccdba] bg-[#faf4ee]/60 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {purpose === "image" && (
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#eadfd1] bg-white flex items-center justify-center">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt={label}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon className="h-5 w-5 text-[#5e6b60]/40" />
              )}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1e2a1f] truncate">{label}</p>
            {autoWebp && purpose === "image" && (
              <p className="text-[10px] font-medium text-[#105000]">
                Tự động tối ưu WebP
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#105000] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0a3a14] disabled:opacity-60 cursor-pointer"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <UploadCloud className="h-3.5 w-3.5" />
          )}
          <span>
            {status === "converting"
              ? "Nén WebP..."
              : status === "uploading"
                ? `${progress}%`
                : purpose === "image"
                  ? "Tải ảnh"
                  : "Chọn file"}
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {status === "uploading" && (
        <div className="mt-2">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eadfd1]">
            <div
              className="h-full rounded-full bg-[#105000] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {status === "done" && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{lastFile}</span>
        </p>
      )}

      {status === "error" && error && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-red-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
