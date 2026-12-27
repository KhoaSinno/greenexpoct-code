"use client";

import { Sparkles, Loader2, CheckCircle2 } from "lucide-react";

interface BilingualTabsProps {
  activeLocale: "vi" | "en";
  onChange: (locale: "vi" | "en") => void;
  viReady: boolean;
  enReady: boolean;
  translating?: boolean;
  onAutoTranslate?: () => void;
}

export function BilingualTabs({
  activeLocale,
  onChange,
  viReady,
  enReady,
  translating = false,
  onAutoTranslate,
}: BilingualTabsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eadfd1] pb-3">
      <div className="inline-flex rounded-xl bg-[#f5eee4] p-1">
        <button
          type="button"
          onClick={() => onChange("vi")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
            activeLocale === "vi"
              ? "bg-[#105000] text-white shadow-xs"
              : "text-[#5e6b60] hover:text-[#1e2a1f]"
          }`}
        >
          <span>Tiếng Việt (VI)</span>
          {viReady && <CheckCircle2 className="h-3.5 w-3.5 text-[#c6ea8f]" />}
        </button>

        <button
          type="button"
          onClick={() => onChange("en")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
            activeLocale === "en"
              ? "bg-[#105000] text-white shadow-xs"
              : "text-[#5e6b60] hover:text-[#1e2a1f]"
          }`}
        >
          <span>English (EN)</span>
          {enReady && <CheckCircle2 className="h-3.5 w-3.5 text-[#c6ea8f]" />}
        </button>
      </div>

      {onAutoTranslate && (
        <button
          type="button"
          disabled={translating || !viReady}
          onClick={onAutoTranslate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#ffcf82] px-3.5 py-1.5 text-xs font-extrabold text-[#2a1d03] shadow-xs transition hover:brightness-95 disabled:opacity-50 cursor-pointer"
          title="Dùng Gemini 3.5 Flash-Lite tự động dịch toàn bộ nội dung từ Tiếng Việt sang Tiếng Anh chuẩn ngoại giao"
        >
          {translating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>
            {translating
              ? "Đang dịch bằng Gemini..."
              : "Tự động dịch VI → EN (Gemini)"}
          </span>
        </button>
      )}
    </div>
  );
}
