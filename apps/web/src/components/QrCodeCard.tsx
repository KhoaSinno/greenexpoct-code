"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Smartphone } from "lucide-react";
import type { Locale } from "@greenexpo/contracts/locale";
import { getUiCopy } from "@/lib/ui-copy";

interface QrCodeCardProps {
  url?: string;
  compact?: boolean;
  label?: string;
  locale?: Locale;
}

export function QrCodeCard({
  url,
  compact = false,
  label,
  locale = "vi",
}: QrCodeCardProps) {
  const copy = getUiCopy(locale).qr;
  const resolvedLabel = label || copy.defaultLabel;
  const [targetUrl, setTargetUrl] = useState(url || "");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    let resolved =
      url || (typeof window !== "undefined" ? window.location.href : "");
    if (resolved) {
      try {
        const u = new URL(resolved);
        u.searchParams.set("lang", locale);
        resolved = u.toString();
      } catch {
        // Keep as-is
      }
    }
    setTargetUrl(resolved);
    if (!resolved) return;

    QRCode.toDataURL(resolved, {
      width: compact ? 132 : 200,
      margin: 1,
      color: {
        dark: "#002A15",
        light: "#FFFFFF",
      },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [url, compact, locale]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `cantho-green-expo-2027-qr-${locale}.png`;
    link.click();
  };

  if (compact) {
    return (
      <div
        className="flex flex-col items-center gap-2 rounded-[20px] p-3 shadow-lg"
        style={{ background: "#F7F4EA", color: "#1E2A1F" }}
      >
        <div className="h-[112px] w-[112px] overflow-hidden rounded-[12px] bg-white p-1.5 flex items-center justify-center">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={resolvedLabel}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="h-full w-full animate-pulse rounded bg-[#EAF2E1]" />
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[12px] font-bold tracking-tight text-[#0E4600]">
          <Smartphone className="h-3.5 w-3.5" />
          <span>{resolvedLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-[20px] border p-5 flex flex-col items-center text-center gap-3"
      style={{
        background: "var(--surface)",
        borderColor: "var(--line)",
        boxShadow: "var(--shadow)",
      }}
    >
      <div
        className="flex items-center gap-2 text-sm font-bold"
        style={{ color: "var(--green)" }}
      >
        <Smartphone className="h-4 w-4" />
        <span>{resolvedLabel}</span>
      </div>
      <div
        className="rounded-[16px] border p-2.5 bg-white"
        style={{ borderColor: "var(--line)" }}
      >
        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={resolvedLabel}
            className="h-[164px] w-[164px] object-contain"
          />
        ) : (
          <div className="h-[164px] w-[164px] animate-pulse rounded bg-[#EAF2E1]" />
        )}
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
        {copy.desc}
      </p>
      {targetUrl && (
        <div
          className="w-full truncate rounded-lg px-2.5 py-1.5 text-[11px] font-mono-code"
          style={{ background: "var(--surface-2)", color: "var(--muted)" }}
          title={targetUrl}
        >
          {targetUrl}
        </div>
      )}
      <button
        type="button"
        onClick={handleDownload}
        className="gv-btn-soft w-full text-sm !py-2.5"
      >
        <Download className="h-4 w-4" />
        <span>{copy.download}</span>
      </button>
    </div>
  );
}
