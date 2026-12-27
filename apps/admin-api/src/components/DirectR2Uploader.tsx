"use client";

import { useRef, useState } from "react";
import { UploadCloud, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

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
  helperText?: string;
  onUploaded: (result: UploadedFileResult) => void;
}

export function DirectR2Uploader({
  label,
  accept,
  purpose,
  mediaKind,
  slug,
  prefix,
  helperText,
  onUploaded,
}: DirectR2UploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number>(0);
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">(
    "idle"
  );
  const [error, setError] = useState<string>("");
  const [lastFile, setLastFile] = useState<string>("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    setError("");
    setProgress(0);
    setStatus("uploading");
    setLastFile(file.name);

    try {
      // 1. Request ContentLength-locked Presigned PUT URL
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
        throw new Error(presign.error || "Không thể tạo liên kết upload R2.");
      }

      // 2. Direct browser PUT to Cloudflare R2 with real-time XHR % progress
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
            reject(
              new Error(
                `Upload R2 thất bại (HTTP ${xhr.status}). Kiểm tra lại cấu hình CORS của bucket.`
              )
            );
          }
        };
        xhr.onerror = () =>
          reject(
            new Error(
              "Lỗi mạng hoặc CORS khi upload thẳng lên Cloudflare R2."
            )
          );
        xhr.send(file);
      });

      // 3. Register uploaded asset in MediaAsset table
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
      setError(err instanceof Error ? err.message : "Upload thất bại.");
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-[#dccdba] bg-[#faf4ee]/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#1e2a1f]">{label}</p>
          {helperText && (
            <p className="text-[11px] text-[#5e6b60]">{helperText}</p>
          )}
        </div>
        <button
          type="button"
          disabled={status === "uploading"}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#105000] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0a3a14] disabled:opacity-60 cursor-pointer"
        >
          {status === "uploading" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <UploadCloud className="h-3.5 w-3.5" />
          )}
          <span>{status === "uploading" ? `${progress}%` : "Chọn file lên R2"}</span>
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
        <div className="mt-2.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#eadfd1]">
            <div
              className="h-full rounded-full bg-[#105000] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 truncate text-[11px] text-[#5e6b60]">
            Đang đẩy thẳng lên Cloudflare R2: {lastFile} ({progress}%)
          </p>
        </div>
      )}

      {status === "done" && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Đã tải xong: {lastFile}</span>
        </p>
      )}

      {status === "error" && error && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-red-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
