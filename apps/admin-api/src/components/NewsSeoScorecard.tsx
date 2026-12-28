"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Loader2,
  Globe,
} from "lucide-react";
import { useToast } from "./ToastProvider";

interface NewsSeoScorecardProps {
  locale: "vi" | "en";
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  coverKey: string;
  categoryName: string;
  linkedCount: number;
  enReady: boolean;
  onApplySuggestion: (suggestion: {
    seoTitle: string;
    seoDescription: string;
    tags: string[];
  }) => void;
}

export function NewsSeoScorecard({
  locale,
  slug,
  title,
  excerpt,
  content,
  seoTitle,
  seoDescription,
  tags,
  coverKey,
  categoryName,
  linkedCount,
  enReady,
  onApplySuggestion,
}: NewsSeoScorecardProps) {
  const toast = useToast();
  const [generating, setGenerating] = useState(false);

  const effectiveTitle = (seoTitle || title).trim();
  const effectiveDesc = (seoDescription || excerpt).trim();

  const analysis = useMemo(() => {
    const plain = content
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const words = plain ? plain.split(" ").length : 0;
    const headingCount = (content.match(/<h[23]\b/gi) || []).length;
    const hasInternalLink =
      linkedCount > 0 || /href="\/(san-pham|trai-nghiem-360|tin-tuc)/i.test(content);

    const checks = [
      {
        label: `SEO Title (${effectiveTitle.length}/65 ký tự)`,
        ok: effectiveTitle.length >= 40 && effectiveTitle.length <= 65,
        pts: effectiveTitle.length >= 40 && effectiveTitle.length <= 65 ? 15 : effectiveTitle.length >= 20 ? 8 : 0,
        hint: "Tối ưu 40–65 ký tự để không bị cắt trên Google.",
      },
      {
        label: `Meta Description (${effectiveDesc.length}/160 ký tự)`,
        ok: effectiveDesc.length >= 110 && effectiveDesc.length <= 160,
        pts: effectiveDesc.length >= 110 && effectiveDesc.length <= 160 ? 15 : effectiveDesc.length >= 50 ? 8 : 0,
        hint: "Tối ưu 110–160 ký tự để tăng tỉ lệ nhấp (CTR).",
      },
      {
        label: `Độ dài bài viết (${words} từ)`,
        ok: words >= 300,
        pts: words >= 600 ? 20 : words >= 300 ? 14 : words >= 100 ? 6 : 0,
        hint: "Nên đạt tối thiểu 300 từ (600+ từ cho bài SEO chuyên sâu).",
      },
      {
        label: `Cấu trúc mục lục H2 / H3 (${headingCount} mục)`,
        ok: headingCount >= 2,
        pts: headingCount >= 2 ? 15 : headingCount === 1 ? 8 : 0,
        hint: "Thêm từ 2 tiêu đề H2/H3 để tự sinh Mục lục bài viết & tăng trích dẫn AI.",
      },
      {
        label: "Ảnh bìa WebP chuẩn Discover (1200×630)",
        ok: Boolean(coverKey.trim()),
        pts: coverKey.trim() ? 10 : 0,
        hint: "Tải ảnh bìa để hiển thị đẹp trên Google Discover & Facebook/Zalo.",
      },
      {
        label: `Thẻ từ khóa (${tags.length} thẻ)`,
        ok: tags.length >= 3 && tags.length <= 8,
        pts: tags.length >= 3 && tags.length <= 8 ? 10 : tags.length > 0 ? 5 : 0,
        hint: "Gắn 3–8 thẻ từ khóa để tạo cụm chủ đề SEO.",
      },
      {
        label: "Liên kết nội bộ (Sản phẩm 3D / Tour 360° / Link)",
        ok: hasInternalLink,
        pts: hasInternalLink ? 10 : 0,
        hint: "Gắn Sản phẩm 3D, Tour 360° hoặc chèn link nội bộ trong bài.",
      },
      {
        label: "Bản dịch Tiếng Anh (Song ngữ hreflang)",
        ok: enReady,
        pts: enReady ? 5 : 0,
        hint: "Bấm 'Tự động dịch VI → EN' để phục vụ khách quốc tế & SEO song ngữ.",
      },
    ];

    const score = checks.reduce((sum, c) => sum + c.pts, 0);
    return { score, checks };
  }, [
    content,
    effectiveTitle,
    effectiveDesc,
    coverKey,
    tags.length,
    linkedCount,
    enReady,
  ]);

  async function handleAiSuggest() {
    if (!title.trim()) {
      toast.error("Vui lòng nhập tiêu đề bài viết trước.");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/seo-suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          title,
          excerpt,
          content,
          categoryName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Không thể gợi ý SEO AI.");
        return;
      }
      onApplySuggestion(data.suggestion);
      toast.success("Đã tạo SEO Title, Meta Description và từ khóa bằng AI.");
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setGenerating(false);
    }
  }

  const scoreTone =
    analysis.score >= 80
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : analysis.score >= 50
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : "bg-red-50 text-red-700 border-red-200";

  return (
    <div className="space-y-3.5 rounded-xl border border-[#eadfd1] bg-white p-3.5">
      {/* Header + Score Pill + AI Suggest Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-extrabold ${scoreTone}`}
          >
            <span>Điểm SEO: {analysis.score}/100</span>
          </span>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={handleAiSuggest}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#ffcf82] px-3 py-1.5 text-[11px] font-bold text-[#2a1d03] transition hover:brightness-95 disabled:opacity-50 cursor-pointer"
        >
          {generating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>{generating ? "Đang tối ưu..." : "Gợi ý SEO bằng AI (Gemini)"}</span>
        </button>
      </div>

      {/* Live Google SERP Preview */}
      <div className="rounded-xl border border-[#eadfd1] bg-[#faf4ee]/70 p-3 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] text-[#5e6b60]">
          <Globe className="h-3 w-3 text-[#105000]" />
          <span className="truncate">
            canthogreenexpo.com › tin-tuc › {slug || "duong-dan-bai-viet"}
          </span>
        </div>
        <p className="line-clamp-1 text-sm font-bold text-[#1a0dab]">
          {effectiveTitle || "Tiêu đề bài viết hiển thị trên Google Search"}
        </p>
        <p className="line-clamp-2 text-xs leading-relaxed text-[#4d5156]">
          {effectiveDesc ||
            "Mô tả ngắn (Meta Description) giúp người đọc hiểu nhanh nội dung bài viết khi tìm kiếm trên Google..."}
        </p>
      </div>

      {/* Realtime SEO Checklist */}
      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {analysis.checks.map((c) => (
          <li
            key={c.label}
            title={c.hint}
            className="flex items-start gap-1.5 text-[11px]"
          >
            {c.ok ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            )}
            <span className={c.ok ? "text-[#1e2a1f]" : "text-[#5e6b60]"}>
              {c.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
