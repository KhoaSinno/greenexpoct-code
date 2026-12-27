"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, X, QrCode } from "lucide-react";

interface QrExportModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  publicPath: string; // e.g. /san-pham/slug or /trai-nghiem-360/slug
  siteBaseUrl?: string;
}

export function QrExportModal({
  open,
  onClose,
  title,
  publicPath,
  siteBaseUrl = "https://canthogreenexpo.com",
}: QrExportModalProps) {
  const [viQr, setViQr] = useState("");
  const [enQr, setEnQr] = useState("");

  const base = siteBaseUrl.replace(/\/+$/, "");
  const viUrl = `${base}${publicPath}?lang=vi`;
  const enUrl = `${base}${publicPath}?lang=en`;

  useEffect(() => {
    if (!open) return;
    const opts = {
      width: 1024,
      margin: 2,
      color: { dark: "#002A15", light: "#FFFFFF" },
    };
    QRCode.toDataURL(viUrl, opts).then(setViQr).catch(() => {});
    QRCode.toDataURL(enUrl, opts).then(setEnQr).catch(() => {});
  }, [open, viUrl, enUrl]);

  if (!open) return null;

  const downloadPng = (dataUrl: string, suffix: string) => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `qr-${publicPath.replace(/[^a-z0-9]+/gi, "-")}-${suffix}.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#eadfd1] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#105000]" />
            <div>
              <h2 className="text-base font-bold text-[#1e2a1f]">
                Xuất mã QR Standee (1024×1024px)
              </h2>
              <p className="text-xs text-[#5e6b60]">{title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5e6b60] hover:bg-[#f5eee4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col items-center rounded-xl border border-[#eadfd1] bg-[#faf4ee] p-4">
            <span className="mb-2 rounded-full bg-[#105000] px-2.5 py-0.5 text-[11px] font-bold text-[#ffcf82]">
              Bản Tiếng Việt (?lang=vi)
            </span>
            {viQr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={viQr}
                alt="QR Tiếng Việt"
                className="h-48 w-48 rounded-lg bg-white p-2 shadow-xs"
              />
            )}
            <p className="mt-2 w-full truncate text-center font-mono text-[10px] text-[#5e6b60]">
              {viUrl}
            </p>
            <button
              type="button"
              onClick={() => downloadPng(viQr, "vi")}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#105000] px-3 py-2 text-xs font-bold text-white hover:bg-[#0a3a14] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Tải PNG in Standee (VI)</span>
            </button>
          </div>

          <div className="flex flex-col items-center rounded-xl border border-[#eadfd1] bg-[#faf4ee] p-4">
            <span className="mb-2 rounded-full bg-[#002a15] px-2.5 py-0.5 text-[11px] font-bold text-white">
              International English (?lang=en)
            </span>
            {enQr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={enQr}
                alt="QR English"
                className="h-48 w-48 rounded-lg bg-white p-2 shadow-xs"
              />
            )}
            <p className="mt-2 w-full truncate text-center font-mono text-[10px] text-[#5e6b60]">
              {enUrl}
            </p>
            <button
              type="button"
              onClick={() => downloadPng(enQr, "en")}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#002a15] px-3 py-2 text-xs font-bold text-[#ffcf82] hover:opacity-95 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Tải PNG in Standee (EN)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
