"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  Trash2,
  QrCode,
  Volume2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { BilingualTabs } from "./BilingualTabs";
import { DirectR2Uploader } from "./DirectR2Uploader";
import { JobProgressBadge } from "./JobProgressBadge";
import { QrExportModal } from "./QrExportModal";
import { resolvePreviewUrl, slugifyVietnamese } from "@/lib/cdn";

export interface TourTranslationForm {
  locale: "vi" | "en";
  title: string;
  tagline: string;
  location: string;
  zone: string;
  description: string;
  intro: string;
  storyLead: string;
  storyBlocks: { heading: string; body: string }[];
  steps: { label: string; title: string; detail: string }[];
  metrics: { value: string; label: string }[];
  ttsScript: string;
  ttsAudioKey: string | null;
}

export interface TourFormInitial {
  id?: string;
  slug: string;
  number: string;
  zoneColor: string;
  thumbnailKey: string;
  tourSourceType: "EXTERNAL_URL" | "ZIP_PACKAGE";
  tourEntryKey: string;
  tourStoragePrefix: string | null;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
  relatedProductIds: string[];
  translations: TourTranslationForm[];
}

function emptyTourTranslation(locale: "vi" | "en"): TourTranslationForm {
  return {
    locale,
    title: "",
    tagline: "",
    location: locale === "en" ? "Can Tho Green Expo 2027" : "Không gian 360° Cần Thơ",
    zone: "",
    description: "",
    intro: "",
    storyLead: "",
    storyBlocks: [],
    steps: [],
    metrics: [],
    ttsScript: "",
    ttsAudioKey: null,
  };
}

export function TourEditorForm({
  initial,
  allProducts,
  cdnBaseUrl,
}: {
  initial?: TourFormInitial;
  allProducts: { id: string; slug: string; name: string }[];
  cdnBaseUrl: string;
}) {
  const router = useRouter();
  const isEdit = Boolean(initial?.id);

  const [slug, setSlug] = useState(initial?.slug || "");
  const [number, setNumber] = useState(initial?.number || "01");
  const [zoneColor, setZoneColor] = useState(initial?.zoneColor || "var(--forest)");
  const [thumbnailKey, setThumbnailKey] = useState(initial?.thumbnailKey || "");
  const [tourSourceType, setTourSourceType] = useState<"EXTERNAL_URL" | "ZIP_PACKAGE">(
    initial?.tourSourceType || "EXTERNAL_URL"
  );
  const [tourEntryKey, setTourEntryKey] = useState(initial?.tourEntryKey || "");
  const [tourStoragePrefix, setTourStoragePrefix] = useState(
    initial?.tourStoragePrefix || ""
  );
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">(
    initial?.status || "DRAFT"
  );
  const [sortOrder, setSortOrder] = useState(initial?.sortOrder ?? 0);
  const [relatedProductIds, setRelatedProductIds] = useState<string[]>(
    initial?.relatedProductIds || []
  );

  const [vi, setVi] = useState<TourTranslationForm>(
    initial?.translations.find((t) => t.locale === "vi") ||
      emptyTourTranslation("vi")
  );
  const [en, setEn] = useState<TourTranslationForm>(
    initial?.translations.find((t) => t.locale === "en") ||
      emptyTourTranslation("en")
  );

  const [activeLocale, setActiveLocale] = useState<"vi" | "en">("vi");
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [zipJobId, setZipJobId] = useState<string | null>(null);
  const [ttsJobId, setTtsJobId] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ ok?: string; err?: string }>({});

  const current = activeLocale === "vi" ? vi : en;
  const setCurrent = activeLocale === "vi" ? setVi : setEn;

  const viReady = Boolean(vi.title.trim());
  const enReady = Boolean(en.title.trim());

  async function handleAutoTranslate() {
    setFeedback({});
    setTranslating(true);
    try {
      const res = await fetch("/api/admin/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: "TourScene",
          sourceLocale: "vi",
          targetLocale: "en",
          payload: {
            title: vi.title,
            tagline: vi.tagline,
            location: vi.location,
            zone: vi.zone,
            description: vi.description,
            intro: vi.intro,
            storyLead: vi.storyLead,
            storyBlocks: vi.storyBlocks,
            steps: vi.steps,
            metrics: vi.metrics,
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
        title: t.title || prev.title,
        tagline: t.tagline ?? prev.tagline,
        location: t.location ?? prev.location,
        zone: t.zone ?? prev.zone,
        description: t.description ?? prev.description,
        intro: t.intro ?? prev.intro,
        storyLead: t.storyLead ?? prev.storyLead,
        storyBlocks: Array.isArray(t.storyBlocks) ? t.storyBlocks : prev.storyBlocks,
        steps: Array.isArray(t.steps) ? t.steps : prev.steps,
        metrics: Array.isArray(t.metrics) ? t.metrics : prev.metrics,
        ttsScript: t.ttsScript ?? prev.ttsScript,
      }));
      setActiveLocale("en");
      setFeedback({
        ok: `Đã tự động dịch Tour 360° VI → EN bằng ${data.model}!`,
      });
    } catch {
      setFeedback({ err: "Lỗi mạng khi gọi Gemini Translate." });
    } finally {
      setTranslating(false);
    }
  }

  async function handleTriggerZipExtract(rawZipKey: string) {
    if (!initial?.id) {
      setFeedback({
        err: "Hãy bấm Lưu Tour 360° (nháp) trước khi tải lên gói .zip để Worker giải nén.",
      });
      return;
    }
    const res = await fetch("/api/admin/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "EXTRACT_TOUR_360",
        entityType: "TourScene",
        entityId: initial.id,
        sourceKey: rawZipKey,
        options: {},
      }),
    });
    const data = await res.json();
    if (res.ok && data.job?.id) {
      setZipJobId(data.job.id);
    } else {
      setFeedback({ err: data.error || "Không thể tạo job giải nén Tour 360°." });
    }
  }

  async function handleTriggerTts(locale: "vi" | "en") {
    if (!initial?.id) {
      setFeedback({ err: "Hãy bấm Lưu Tour trước khi tạo MP3 thuyết minh." });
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
        entityType: "TourScene",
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

    const translations: TourTranslationForm[] = [vi];
    if (en.title.trim()) translations.push(en);

    try {
      const url = isEdit ? `/api/admin/tours/${initial!.id}` : "/api/admin/tours";
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim(),
          number: number.trim(),
          zoneColor,
          thumbnailKey: thumbnailKey.trim(),
          tourSourceType,
          tourEntryKey: tourEntryKey.trim(),
          tourStoragePrefix: tourStoragePrefix.trim() || null,
          status,
          sortOrder: Number(sortOrder) || 0,
          relatedProductIds,
          translations,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ err: data.error || "Không thể lưu Tour 360°." });
        return;
      }
      setFeedback({ ok: "Đã lưu Tour 360° và đồng bộ cache trang công khai!" });
      if (!isEdit && data.tour?.id) {
        router.push(`/tours/${data.tour.id}`);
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
    if (!confirm(`Xóa vĩnh viễn không gian 360° "${vi.title || slug}"?`)) return;
    const res = await fetch(`/api/admin/tours/${initial.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.push("/tours");
      router.refresh();
    }
  }

  const toggleProduct = (id: string) => {
    setRelatedProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eadfd1] bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-lg font-bold text-[#1e2a1f]">
            {isEdit ? `Chỉnh sửa Tour 360°: ${vi.title || slug}` : "Thêm Khu vực Tour 360° mới"}
          </h1>
          <p className="text-xs text-[#5e6b60]">
            Hỗ trợ link ngoài (Panoee) hoặc upload gói .zip trực tiếp lên R2 để Worker giải nén streaming
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isEdit && slug && (
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdba] bg-[#faf4ee] px-3 py-2 text-xs font-bold text-[#105000] cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>QR Standee</span>
            </button>
          )}
          {isEdit && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Xóa</span>
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Đang lưu..." : "Lưu Tour 360°"}</span>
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
                  Tiêu đề khu vực ({activeLocale.toUpperCase()}) *
                </label>
                <input
                  type="text"
                  required={activeLocale === "vi"}
                  value={current.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCurrent((p) => ({ ...p, title: val }));
                    if (!isEdit && activeLocale === "vi" && !slug) {
                      setSlug(slugifyVietnamese(val));
                    }
                  }}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Khẩu hiệu / Tagline ({activeLocale.toUpperCase()})
                </label>
                <input
                  type="text"
                  value={current.tagline}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, tagline: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Tên phân khu
                </label>
                <input
                  type="text"
                  value={current.zone}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, zone: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Vị trí hiển thị
                </label>
                <input
                  type="text"
                  value={current.location}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, location: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={2}
                  value={current.description}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, description: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Giới thiệu chi tiết
                </label>
                <textarea
                  rows={3}
                  value={current.intro}
                  onChange={(e) =>
                    setCurrent((p) => ({ ...p, intro: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2 space-y-2 border-t border-[#eadfd1] pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#1e2a1f]">
                    Kịch bản thuyết minh ({activeLocale.toUpperCase()})
                  </label>
                  {isEdit && (
                    <button
                      type="button"
                      onClick={() => handleTriggerTts(activeLocale)}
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
        </div>

        {/* RIGHT: Source, Thumbnail & Linked 3D Products */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-3.5">
            <h2 className="text-sm font-bold text-[#1e2a1f]">
              Nguồn Tour 360° &amp; Ảnh đại diện
            </h2>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Slug *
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
                  Số khu
                </label>
                <input
                  type="text"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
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
                  Loại nguồn 360°
                </label>
                <select
                  value={tourSourceType}
                  onChange={(e) =>
                    setTourSourceType(
                      e.target.value as "EXTERNAL_URL" | "ZIP_PACKAGE"
                    )
                  }
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs font-bold"
                >
                  <option value="EXTERNAL_URL">Link ngoài (Panoee...)</option>
                  <option value="ZIP_PACKAGE">Gói .zip trên R2</option>
                </select>
              </div>
            </div>

            {tourSourceType === "ZIP_PACKAGE" ? (
              <div className="space-y-2">
                <DirectR2Uploader
                  label="Tải gói Tour 360° HTML5 (.zip)"
                  accept=".zip"
                  purpose="tour-zip"
                  mediaKind="TOUR_ZIP"
                  slug={slug || "tour"}
                  helperText="Upload thẳng lên R2 (tối đa 800 MB) → Worker tự giải nén streaming"
                  onUploaded={(res) => handleTriggerZipExtract(res.storageKey)}
                />
                {zipJobId && (
                  <JobProgressBadge
                    jobId={zipJobId}
                    onComplete={(job) => {
                      const entry = job.resultJson?.tourEntryKey;
                      const prefix = job.resultJson?.tourStoragePrefix;
                      if (typeof entry === "string") setTourEntryKey(entry);
                      if (typeof prefix === "string") setTourStoragePrefix(prefix);
                    }}
                  />
                )}
              </div>
            ) : null}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                URL / Entry Key Tour 360° *
              </label>
              <input
                type="text"
                required
                value={tourEntryKey}
                onChange={(e) => setTourEntryKey(e.target.value)}
                placeholder="https://tour.panoee.net/... hoặc public/tours/.../index.html"
                className="w-full rounded-xl border border-[#dccdba] px-3 py-2 font-mono text-[11px]"
              />
            </div>

            <DirectR2Uploader
              label="Ảnh đại diện Khu 360°"
              accept=".webp,.jpg,.jpeg,.png,.avif"
              purpose="image"
              mediaKind="IMAGE"
              slug={slug || "tour"}
              prefix="thumb"
              onUploaded={(res) => setThumbnailKey(res.storageKey)}
            />
            <input
              type="text"
              required
              value={thumbnailKey}
              onChange={(e) => setThumbnailKey(e.target.value)}
              className="w-full rounded-xl border border-[#dccdba] px-3 py-1.5 font-mono text-[11px]"
            />
          </div>

          {/* Linked 3D Products */}
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1e2a1f]">
              Sản phẩm 3D gắn kết ({relatedProductIds.length})
            </h2>
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {allProducts.map((p) => {
                const checked = relatedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs cursor-pointer ${
                      checked
                        ? "border-[#105000] bg-[#eaf2e1] font-bold text-[#105000]"
                        : "border-[#eadfd1] hover:bg-[#faf4ee]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProduct(p.id)}
                      className="accent-[#105000]"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <QrExportModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title={vi.title || slug}
        publicPath={`/trai-nghiem-360/${slug}`}
      />
    </form>
  );
}
