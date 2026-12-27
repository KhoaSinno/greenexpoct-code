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
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { BilingualTabs } from "./BilingualTabs";
import { DirectR2Uploader } from "./DirectR2Uploader";
import { GlbLivePreview } from "./GlbLivePreview";
import { JobProgressBadge } from "./JobProgressBadge";
import { QrExportModal } from "./QrExportModal";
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
  const isEdit = Boolean(initial?.id);

  const [slug, setSlug] = useState(initial?.slug || "");
  const [category, setCategory] = useState<"craft" | "agri" | "heritage" | "eco">(
    initial?.category || "agri"
  );
  const [categoryColor, setCategoryColor] = useState(
    initial?.categoryColor || "var(--forest)"
  );
  const [traceabilityCode, setTraceabilityCode] = useState(
    initial?.traceabilityCode || ""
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
  const [feedback, setFeedback] = useState<{ ok?: string; err?: string }>({});

  const current = activeLocale === "vi" ? vi : en;
  const setCurrent = activeLocale === "vi" ? setVi : setEn;

  const viReady = Boolean(vi.name.trim() && vi.summary.trim() && vi.story.trim());
  const enReady = Boolean(en.name.trim() && en.summary.trim() && en.story.trim());

  async function handleAutoTranslate() {
    setFeedback({});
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
        setFeedback({ err: data.error || "Không thể dịch tự động." });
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
      setFeedback({
        ok: `Đã tự động dịch VI → EN bằng ${data.model}! Hãy soát nhanh bên tab English rồi bấm Lưu.`,
      });
    } catch {
      setFeedback({ err: "Lỗi mạng khi gọi Gemini Translate." });
    } finally {
      setTranslating(false);
    }
  }

  async function handleTriggerConvert3D(rawKey: string) {
    if (!initial?.id) {
      setFeedback({
        err: "Hãy bấm Lưu sản phẩm (nháp) trước khi chạy chuyển đổi Blender 3D.",
      });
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
    } else {
      setFeedback({ err: data.error || "Không thể tạo job chuyển đổi 3D." });
    }
  }

  async function handleTriggerRenderTts(locale: "vi" | "en") {
    if (!initial?.id) {
      setFeedback({ err: "Hãy bấm Lưu sản phẩm trước khi tạo MP3 thuyết minh." });
      return;
    }
    const script = (locale === "vi" ? vi.ttsScript : en.ttsScript).trim();
    if (!script) {
      setFeedback({ err: "Kịch bản thuyết minh đang trống." });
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
    } else {
      setFeedback({ err: data.error || "Không thể tạo job thuyết minh MP3." });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback({});
    setSaving(true);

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
          slug: slug.trim(),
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
        setFeedback({ err: data.error || "Không thể lưu sản phẩm." });
        return;
      }
      setFeedback({ ok: "Đã lưu sản phẩm và đồng bộ cache trang công khai!" });
      if (!isEdit && data.product?.id) {
        router.push(`/products/${data.product.id}`);
      } else {
        router.refresh();
      }
    } catch {
      setFeedback({ err: "Lỗi kết nối máy chủ." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!initial?.id) return;
    if (!confirm(`Xóa vĩnh viễn sản phẩm "${vi.name || slug}"?`)) return;
    const res = await fetch(`/api/admin/products/${initial.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.push("/products");
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eadfd1] bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-lg font-bold text-[#1e2a1f]">
            {isEdit ? `Chỉnh sửa: ${vi.name || slug}` : "Thêm Sản phẩm 3D mới"}
          </h1>
          <p className="text-xs text-[#5e6b60]">
            Nhập Tiếng Việt → bấm Tự động dịch VI → EN (Gemini) → tải file 3D lên R2
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isEdit && slug && (
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdba] bg-[#faf4ee] px-3 py-2 text-xs font-bold text-[#105000] hover:bg-[#eaf2e1] cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>QR Standee</span>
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

      {feedback.err && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedback.err}</span>
        </div>
      )}
      {feedback.ok && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.ok}</span>
        </div>
      )}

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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Tên sản phẩm ({activeLocale.toUpperCase()}) *
                </label>
                <input
                  type="text"
                  required={activeLocale === "vi"}
                  value={current.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCurrent((p) => ({ ...p, name: val }));
                    if (!isEdit && activeLocale === "vi" && !slug) {
                      setSlug(slugifyVietnamese(val));
                    }
                  }}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm outline-none focus:border-[#105000]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Nhãn phân khu ({activeLocale.toUpperCase()})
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
                  Xuất xứ ({activeLocale.toUpperCase()})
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
                  Đơn vị sản xuất / Nghệ nhân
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
                  Chứng nhận (OCOP / VietGAP / FSC)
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
                  Mô tả ngắn ({activeLocale.toUpperCase()}) *
                </label>
                <textarea
                  rows={2}
                  required={activeLocale === "vi"}
                  value={current.summary}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, summary: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Câu chuyện sản phẩm ({activeLocale.toUpperCase()}) *
                </label>
                <textarea
                  rows={4}
                  required={activeLocale === "vi"}
                  value={current.story}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, story: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Traceability Steps */}
            <div className="space-y-2 border-t border-[#eadfd1] pt-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#1e2a1f]">
                  Hành trình / Truy xuất nguồn gốc ({activeLocale.toUpperCase()})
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
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* TTS Audio Script + Pre-render */}
            <div className="space-y-2 border-t border-[#eadfd1] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#1e2a1f]">
                  Kịch bản thuyết minh ({activeLocale.toUpperCase()})
                </label>
                {isEdit && (
                  <button
                    type="button"
                    onClick={() => handleTriggerRenderTts(activeLocale)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#105000] px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Sinh sẵn MP3 lên R2 ({activeLocale.toUpperCase()})</span>
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={current.ttsScript}
                onChange={(e) =>
                  setCurrent((p) => ({ ...p, ttsScript: e.target.value }))
                }
                className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
              />
              {current.ttsAudioKey && (
                <audio
                  controls
                  className="w-full h-9"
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

        {/* RIGHT: Shared Metadata + R2 Direct Uploads + 3D Preview (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-3.5">
            <h2 className="text-sm font-bold text-[#1e2a1f]">
              Cấu hình chung &amp; Xuất bản
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Slug URL *
                </label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(slugifyVietnamese(e.target.value))}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 font-mono text-xs"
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
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs font-bold"
                >
                  <option value="DRAFT">Nháp (DRAFT)</option>
                  <option value="PUBLISHED">Công khai (PUBLISHED)</option>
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
                  <option value="agri">Nông nghiệp xanh (agri)</option>
                  <option value="eco">Sinh thái &amp; Làng hoa (eco)</option>
                  <option value="craft">Trà đạo &amp; Mỹ nghệ (craft)</option>
                  <option value="heritage">Di sản Tây Đô (heritage)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Kích thước thực (cm)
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
                  Thứ tự &amp; Mã truy xuất
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                    className="w-16 rounded-xl border border-[#dccdba] px-2 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="CTGE-2027-..."
                    value={traceabilityCode}
                    onChange={(e) => setTraceabilityCode(e.target.value)}
                    className="flex-1 rounded-xl border border-[#dccdba] px-2.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3D & Media R2 Panel */}
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#1e2a1f]">
              Ảnh Poster &amp; Mô hình 3D (Cloudflare R2)
            </h2>

            <DirectR2Uploader
              label="Ảnh đại diện (WebP / JPG / PNG)"
              accept=".webp,.jpg,.jpeg,.png,.avif"
              purpose="image"
              mediaKind="IMAGE"
              slug={slug || "product"}
              prefix="poster"
              onUploaded={(res) => setPosterKey(res.storageKey)}
            />
            <input
              type="text"
              required
              placeholder="posterKey (VD: public/images/... hoặc /images/...)"
              value={posterKey}
              onChange={(e) => setPosterKey(e.target.value)}
              className="w-full rounded-xl border border-[#dccdba] px-3 py-1.5 font-mono text-[11px]"
            />

            <DirectR2Uploader
              label="Mô hình 3D chuẩn (.glb)"
              accept=".glb"
              purpose="model"
              mediaKind="GLB_MASTER"
              slug={slug || "product"}
              prefix="master"
              helperText="Upload trực tiếp lên R2 (tối đa 250 MB)"
              onUploaded={(res) => setGlbMasterKey(res.storageKey)}
            />
            <input
              type="text"
              required
              placeholder="glbMasterKey"
              value={glbMasterKey}
              onChange={(e) => setGlbMasterKey(e.target.value)}
              className="w-full rounded-xl border border-[#dccdba] px-3 py-1.5 font-mono text-[11px]"
            />

            <DirectR2Uploader
              label="Tự động chuyển đổi & nén siêu nét từ .fbx / .obj / .zip"
              accept=".fbx,.obj,.zip"
              purpose="raw-3d"
              mediaKind="RAW_3D"
              slug={slug || "product"}
              prefix="raw3d"
              helperText="Đẩy vào Media Worker (Blender 4.2 + Meshopt + KTX2 UASTC + USDZ)"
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
