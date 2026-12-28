"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  Trash2,
  Plus,
  X,
  Volume2,
  QrCode,
  Lock,
  Unlock,
} from "lucide-react";
import { BilingualTabs } from "./BilingualTabs";
import { DirectR2Uploader } from "./DirectR2Uploader";
import { GlbLivePreview } from "./GlbLivePreview";
import { JobProgressBadge } from "./JobProgressBadge";
import { QrExportModal } from "./QrExportModal";
import { RichTextEditor } from "./RichTextEditor";
import { useToast } from "./ToastProvider";
import { resolvePreviewUrl, slugifyVietnamese } from "@/lib/cdn";

export interface ProductTranslationForm {
  locale: "vi" | "en";
  name: string;
  categoryLabel: string;
  origin: string;
  verifiedLabel: string;
  summary: string;
  story: string;
  producer: string;
  moq: string;
  certification: string;
  traceabilitySteps: { step: string; detail: string }[];
  ttsScript: string;
  ttsAudioKey: string | null;
}

export interface ProductFormInitial {
  id?: string;
  slug: string;
  category: "craft" | "agri" | "heritage" | "eco";
  categoryColor: string;
  verified: boolean;
  traceabilityCode: string;
  posterKey: string;
  glbMasterKey: string;
  glbMobileKey: string | null;
  usdzKey: string | null;
  glbMeta: Record<string, unknown>;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
  translations: ProductTranslationForm[];
}

function emptyTranslation(locale: "vi" | "en"): ProductTranslationForm {
  return {
    locale,
    name: "",
    categoryLabel: locale === "en" ? "Green Exhibition" : "Sản phẩm xanh",
    origin: locale === "en" ? "Can Tho City" : "TP. Cần Thơ",
    verifiedLabel: locale === "en" ? "Verified" : "Đã xác minh",
    summary: "",
    story: "",
    producer: "",
    moq: "",
    certification: "",
    traceabilitySteps: [],
    ttsScript: "",
    ttsAudioKey: null,
  };
}

export function ProductEditorForm({
  initial,
  cdnBaseUrl,
}: {
  initial?: ProductFormInitial;
  cdnBaseUrl: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const isEdit = Boolean(initial?.id);

  const [slug, setSlug] = useState(initial?.slug || "");
  const [slugManual, setSlugManual] = useState(isEdit);
  const [category, setCategory] = useState<"craft" | "agri" | "heritage" | "eco">(
    initial?.category || "agri"
  );
  const [categoryColor] = useState(initial?.categoryColor || "var(--forest)");
  const [traceabilityCode, setTraceabilityCode] = useState(
    initial?.traceabilityCode ||
      `CTGE-2027-${Math.floor(100 + Math.random() * 900)}`
  );
  const [posterKey, setPosterKey] = useState(initial?.posterKey || "");
  const [glbMasterKey, setGlbMasterKey] = useState(initial?.glbMasterKey || "");
  const [usdzKey, setUsdzKey] = useState(initial?.usdzKey || "");
  const [dimensions, setDimensions] = useState(
    typeof initial?.glbMeta?.dimensions === "string"
      ? initial.glbMeta.dimensions
      : "30 cm × 30 cm"
  );
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">(
    initial?.status || "DRAFT"
  );
  const [sortOrder, setSortOrder] = useState(initial?.sortOrder ?? 0);

  const [vi, setVi] = useState<ProductTranslationForm>(
    initial?.translations.find((t) => t.locale === "vi") ||
      emptyTranslation("vi")
  );
  const [en, setEn] = useState<ProductTranslationForm>(
    initial?.translations.find((t) => t.locale === "en") ||
      emptyTranslation("en")
  );

  const [activeLocale, setActiveLocale] = useState<"vi" | "en">("vi");
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [ttsJobId, setTtsJobId] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const current = activeLocale === "vi" ? vi : en;
  const setCurrent = activeLocale === "vi" ? setVi : setEn;

  const viReady = Boolean(vi.name.trim() && vi.summary.trim() && vi.story.trim());
  const enReady = Boolean(en.name.trim() && en.summary.trim() && en.story.trim());

  const stripHtml = (s: string) => s.replace(/<[^>]+>/g, "").trim();
  const effectiveSlug = slug.trim() || slugifyVietnamese(vi.name);
  const fieldErrors = {
    name:
      vi.name.trim().length < 2
        ? "Tên sản phẩm (VI) cần tối thiểu 2 ký tự."
        : "",
    summary: !vi.summary.trim() ? "Vui lòng nhập mô tả ngắn (VI)." : "",
    story: !stripHtml(vi.story) ? "Vui lòng nhập câu chuyện sản phẩm (VI)." : "",
    slug:
      effectiveSlug && !/^[a-z0-9-]+$/.test(effectiveSlug)
        ? "Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang."
        : "",
    posterKey: !posterKey.trim() ? "Vui lòng tải lên Ảnh đại diện." : "",
    glbMasterKey: !glbMasterKey.trim()
      ? "Vui lòng tải lên Mô hình 3D (.glb)."
      : "",
  };
  const hasValidationError = Object.values(fieldErrors).some(Boolean);

  async function handleAutoTranslate() {
    setTranslating(true);
    try {
      const res = await fetch("/api/admin/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: "Product",
          sourceLocale: "vi",
          targetLocale: "en",
          payload: {
            name: vi.name,
            categoryLabel: vi.categoryLabel,
            origin: vi.origin,
            verifiedLabel: vi.verifiedLabel,
            summary: vi.summary,
            story: vi.story,
            producer: vi.producer,
            moq: vi.moq,
            certification: vi.certification,
            traceabilitySteps: vi.traceabilitySteps,
            ttsScript: vi.ttsScript,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Không thể dịch tự động.");
        return;
      }
      const t = data.translated || {};
      setEn((prev) => ({
        ...prev,
        name: t.name || prev.name,
        categoryLabel: t.categoryLabel || prev.categoryLabel,
        origin: t.origin || prev.origin,
        verifiedLabel: t.verifiedLabel || prev.verifiedLabel,
        summary: t.summary || prev.summary,
        story: t.story || prev.story,
        producer: t.producer ?? prev.producer,
        moq: t.moq ?? prev.moq,
        certification: t.certification ?? prev.certification,
        traceabilitySteps: Array.isArray(t.traceabilitySteps)
          ? t.traceabilitySteps
          : prev.traceabilitySteps,
        ttsScript: t.ttsScript ?? prev.ttsScript,
      }));
      setActiveLocale("en");
      toast.success("Đã dịch tự động sang Tiếng Anh.");
    } catch {
      toast.error("Lỗi kết nối khi dịch tự động.");
    } finally {
      setTranslating(false);
    }
  }

  async function handleTriggerConvert3D(rawKey: string) {
    if (!initial?.id) {
      toast.error("Vui lòng bấm Lưu sản phẩm trước khi chuyển đổi 3D.");
      return;
    }
    const res = await fetch("/api/admin/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "CONVERT_3D",
        entityType: "Product",
        entityId: initial.id,
        sourceKey: rawKey,
        options: { autoGround: true, losslessKtx2: true },
      }),
    });
    const data = await res.json();
    if (res.ok && data.job?.id) {
      setActiveJobId(data.job.id);
      toast.info("Đang chuyển đổi mô hình 3D...");
    } else {
      toast.error(data.error || "Không thể tạo tiến trình chuyển đổi 3D.");
    }
  }

  async function handleTriggerRenderTts(locale: "vi" | "en") {
    if (!initial?.id) {
      toast.error("Vui lòng bấm Lưu sản phẩm trước khi tạo âm thanh.");
      return;
    }
    const script = (locale === "vi" ? vi.ttsScript : en.ttsScript).trim();
    if (!script) {
      toast.error("Kịch bản thuyết minh đang trống.");
      return;
    }
    const res = await fetch("/api/admin/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "RENDER_TTS",
        entityType: "Product",
        entityId: initial.id,
        sourceKey: `tts:${slug}:${locale}`,
        options: { locale, ttsScript: script, slug },
      }),
    });
    const data = await res.json();
    if (res.ok && data.job?.id) {
      setTtsJobId(data.job.id);
      toast.info("Đang tạo âm thanh thuyết minh...");
    } else {
      toast.error(data.error || "Không thể tạo âm thanh thuyết minh.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (hasValidationError) {
      const firstErr = Object.values(fieldErrors).find(Boolean);
      toast.error(firstErr || "Vui lòng điền đầy đủ các trường bắt buộc.");
      return;
    }
    setSaving(true);

    const finalSlug = slug.trim() || slugifyVietnamese(vi.name) || `sp-${Date.now()}`;
    const translations: ProductTranslationForm[] = [vi];
    if (en.name.trim() && en.summary.trim() && en.story.trim()) {
      translations.push(en);
    }

    try {
      const url = isEdit
        ? `/api/admin/products/${initial!.id}`
        : "/api/admin/products";
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: finalSlug,
          category,
          categoryColor,
          verified: true,
          traceabilityCode,
          posterKey: posterKey.trim(),
          glbMasterKey: glbMasterKey.trim(),
          glbMobileKey: null,
          usdzKey: usdzKey.trim() || null,
          glbMeta: {
            ...(initial?.glbMeta || {}),
            dimensions,
            format: "Mobile & Desktop",
          },
          status,
          sortOrder: Number(sortOrder) || 0,
          translations,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Không thể lưu sản phẩm.");
        return;
      }
      toast.success("Đã lưu sản phẩm.");
      if (!isEdit && data.product?.id) {
        router.push(`/products/${data.product.id}`);
      } else {
        router.refresh();
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!initial?.id) return;
    if (!confirm(`Xóa sản phẩm "${vi.name || slug}"?`)) return;
    const res = await fetch(`/api/admin/products/${initial.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast.success("Đã xóa sản phẩm.");
      router.push("/products");
      router.refresh();
    } else {
      toast.error("Không thể xóa sản phẩm.");
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eadfd1] bg-white px-5 py-4 shadow-xs">
        <h1 className="text-lg font-bold text-[#1e2a1f]">
          {isEdit ? vi.name || slug : "Thêm sản phẩm 3D mới"}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {isEdit && slug && (
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdba] bg-[#faf4ee] px-3 py-2 text-xs font-bold text-[#105000] hover:bg-[#eaf2e1] cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>Mã QR</span>
            </button>
          )}
          {isEdit && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Xóa</span>
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a3a14] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Đang lưu..." : "Lưu sản phẩm"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: Bilingual Content (7 cols) */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-4">
            <BilingualTabs
              activeLocale={activeLocale}
              onChange={setActiveLocale}
              viReady={viReady}
              enReady={enReady}
              translating={translating}
              onAutoTranslate={handleAutoTranslate}
            />

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Tên sản phẩm *
                </label>
                <input
                  type="text"
                  value={current.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCurrent((p) => ({ ...p, name: val }));
                    if (activeLocale === "vi" && !slugManual) {
                      setSlug(slugifyVietnamese(val));
                    }
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                    activeLocale === "vi" && (submitted || vi.name.length > 0) && fieldErrors.name
                      ? "border-red-400 focus:border-red-500"
                      : "border-[#dccdba] focus:border-[#105000]"
                  }`}
                />
                {activeLocale === "vi" && (submitted || vi.name.length > 0) && fieldErrors.name && (
                  <p className="mt-1 text-[11px] font-semibold text-red-600">{fieldErrors.name}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Nhãn phân khu
                </label>
                <input
                  type="text"
                  value={current.categoryLabel}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, categoryLabel: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Xuất xứ
                </label>
                <input
                  type="text"
                  value={current.origin}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, origin: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Đơn vị sản xuất
                </label>
                <input
                  type="text"
                  value={current.producer}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, producer: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Chứng nhận
                </label>
                <input
                  type="text"
                  value={current.certification}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, certification: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Mô tả ngắn *
                </label>
                <textarea
                  rows={2}
                  value={current.summary}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, summary: e.target.value }))
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                    activeLocale === "vi" && submitted && fieldErrors.summary
                      ? "border-red-400 focus:border-red-500"
                      : "border-[#dccdba] focus:border-[#105000]"
                  }`}
                />
                {activeLocale === "vi" && submitted && fieldErrors.summary && (
                  <p className="mt-1 text-[11px] font-semibold text-red-600">{fieldErrors.summary}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Câu chuyện sản phẩm *
                </label>
                <RichTextEditor
                  value={current.story}
                  slug={slug || "product"}
                  onChange={(html) =>
                    setCurrent((p) => ({ ...p, story: html }))
                  }
                />
              </div>
            </div>

            {/* Traceability Steps */}
            <div className="space-y-2 border-t border-[#eadfd1] pt-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#1e2a1f]">
                  Truy xuất nguồn gốc
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setCurrent((p) => ({
                      ...p,
                      traceabilitySteps: [
                        ...p.traceabilitySteps,
                        { step: "", detail: "" },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#eaf2e1] px-2.5 py-1 text-[11px] font-bold text-[#105000] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Thêm bước</span>
                </button>
              </div>
              {current.traceabilitySteps.map((st, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Tên bước"
                    value={st.step}
                    onChange={(e) => {
                      const next = [...current.traceabilitySteps];
                      next[idx] = { ...next[idx], step: e.target.value };
                      setCurrent((p) => ({ ...p, traceabilitySteps: next }));
                    }}
                    className="w-1/3 rounded-lg border border-[#dccdba] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Chi tiết"
                    value={st.detail}
                    onChange={(e) => {
                      const next = [...current.traceabilitySteps];
                      next[idx] = { ...next[idx], detail: e.target.value };
                      setCurrent((p) => ({ ...p, traceabilitySteps: next }));
                    }}
                    className="flex-1 rounded-lg border border-[#dccdba] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCurrent((p) => ({
                        ...p,
                        traceabilitySteps: p.traceabilitySteps.filter(
                          (_, i) => i !== idx
                        ),
                      }))
                    }
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* TTS Audio Script + Pre-render */}
            <div className="space-y-2.5 border-t border-[#eadfd1] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#1e2a1f]">
                  Kịch bản thuyết minh
                </label>
                {isEdit && (
                  <button
                    type="button"
                    onClick={() => handleTriggerRenderTts(activeLocale)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#105000] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0a3a14] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Tạo âm thanh MP3</span>
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={current.ttsScript}
                onChange={(e) =>
                  setCurrent((p) => ({ ...p, ttsScript: e.target.value }))
                }
                className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm outline-none focus:border-[#105000]"
              />
              {current.ttsAudioKey && (
                <audio
                  key={current.ttsAudioKey}
                  controls
                  preload="metadata"
                  className="w-full h-10"
                  src={resolvePreviewUrl(current.ttsAudioKey, cdnBaseUrl)}
                />
              )}
              {ttsJobId && (
                <JobProgressBadge
                  jobId={ttsJobId}
                  onComplete={(job) => {
                    const key = job.resultJson?.storageKey;
                    if (typeof key === "string") {
                      setCurrent((p) => ({ ...p, ttsAudioKey: key }));
                    }
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Settings + Media (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-3.5">
            <h2 className="text-sm font-bold text-[#1e2a1f]">
              Cấu hình &amp; Xuất bản
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#5e6b60]">
                    Đường dẫn (Tự động sinh)
                  </label>
                  <button
                    type="button"
                    onClick={() => setSlugManual((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#105000] hover:underline cursor-pointer"
                  >
                    {slugManual ? (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>Khóa tự động</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3 w-3" />
                        <span>Sửa tay</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  readOnly={!slugManual}
                  value={slug}
                  onChange={(e) => setSlug(slugifyVietnamese(e.target.value))}
                  className={`w-full rounded-xl border border-[#dccdba] px-3 py-2 font-mono text-xs ${
                    slugManual ? "bg-white" : "bg-[#faf4ee] text-[#5e6b60]"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Trạng thái
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "DRAFT" | "PUBLISHED")
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    status === "PUBLISHED"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-slate-300 bg-slate-100 text-slate-600"
                  }`}
                >
                  <option value="DRAFT">Nháp</option>
                  <option value="PUBLISHED">Xuất bản</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Danh mục
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(
                      e.target.value as "craft" | "agri" | "heritage" | "eco"
                    )
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs font-bold"
                >
                  <option value="agri">Nông nghiệp xanh</option>
                  <option value="eco">Sinh thái &amp; Làng hoa</option>
                  <option value="craft">Trà đạo &amp; Mỹ nghệ</option>
                  <option value="heritage">Di sản Tây Đô</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Kích thước thực
                </label>
                <input
                  type="text"
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Thứ tự hiển thị
                </label>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs"
                />
              </div>

              <div className="col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Mã truy xuất
                </label>
                <input
                  type="text"
                  value={traceabilityCode}
                  onChange={(e) => setTraceabilityCode(e.target.value)}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          {/* Media Panel */}
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-3.5">
            <h2 className="text-sm font-bold text-[#1e2a1f]">
              Ảnh đại diện &amp; Mô hình 3D
            </h2>

            <DirectR2Uploader
              label="Ảnh đại diện"
              accept="image/*"
              purpose="image"
              mediaKind="IMAGE"
              slug={slug || "product"}
              prefix="poster"
              autoWebp
              previewUrl={resolvePreviewUrl(posterKey, cdnBaseUrl)}
              onUploaded={(res) => setPosterKey(res.storageKey)}
            />

            <DirectR2Uploader
              label="Mô hình 3D (.glb)"
              accept=".glb"
              purpose="model"
              mediaKind="GLB_MASTER"
              slug={slug || "product"}
              prefix="master"
              onUploaded={(res) => setGlbMasterKey(res.storageKey)}
            />

            <DirectR2Uploader
              label="Chuyển đổi tự động (.fbx / .obj / .zip)"
              accept=".fbx,.obj,.zip"
              purpose="raw-3d"
              mediaKind="RAW_3D"
              slug={slug || "product"}
              prefix="raw3d"
              onUploaded={(res) => handleTriggerConvert3D(res.storageKey)}
            />

            {activeJobId && (
              <JobProgressBadge
                jobId={activeJobId}
                onComplete={(job) => {
                  const glb = job.resultJson?.glbMasterKey;
                  const usdz = job.resultJson?.usdzKey;
                  if (typeof glb === "string") setGlbMasterKey(glb);
                  if (typeof usdz === "string") setUsdzKey(usdz);
                }}
              />
            )}

            <GlbLivePreview
              glbUrl={resolvePreviewUrl(glbMasterKey, cdnBaseUrl)}
              posterUrl={resolvePreviewUrl(posterKey, cdnBaseUrl)}
            />
          </div>
        </div>
      </div>

      <QrExportModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title={vi.name || slug}
        publicPath={`/san-pham/${slug}`}
      />
    </form>
  );
}
