"use client";

import { useEffect, useState } from "react";
import { Box, CheckCircle2, AlertTriangle } from "lucide-react";

let mvPromise: Promise<void> | null = null;
function loadModelViewer(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (customElements.get("model-viewer")) return Promise.resolve();
  if (!mvPromise) {
    mvPromise = new Promise((resolve) => {
      const s = document.createElement("script");
      s.type = "module";
      s.src =
        "https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js";
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
  }
  return mvPromise;
}

interface GlbLivePreviewProps {
  glbUrl: string;
  posterUrl?: string;
}

export function GlbLivePreview({ glbUrl, posterUrl }: GlbLivePreviewProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadModelViewer().then(() => setReady(true));
  }, []);

  if (!glbUrl) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#dccdba] bg-[#faf4ee] text-xs text-[#5e6b60]">
        <Box className="mb-2 h-6 w-6 opacity-40" />
        <span>Chưa có mô hình 3D (.glb) để xem trước</span>
      </div>
    );
  }

  const isHttpsOrLocal =
    glbUrl.startsWith("https://") ||
    glbUrl.startsWith("http://") ||
    glbUrl.startsWith("/");

  return (
    <div className="space-y-2">
      <div className="relative h-64 w-full overflow-hidden rounded-xl border border-[#eadfd1] bg-gradient-to-b from-white to-[#eaf2e1]">
        {ready && isHttpsOrLocal ? (
          <model-viewer
            src={glbUrl}
            poster={posterUrl}
            camera-controls
            auto-rotate
            shadow-intensity="1"
            style={{ width: "100%", height: "100%", display: "block" }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#5e6b60]">
            Đang tải trình xem trước 3D...
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {glbUrl.toLowerCase().includes(".glb") ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            Định dạng GLB chuẩn Web/AR
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
            <AlertTriangle className="h-3 w-3" />
            Kiểm tra lại đuôi file .glb
          </span>
        )}
      </div>
    </div>
  );
}
