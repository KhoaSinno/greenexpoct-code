"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  Trash2,
  Lock,
  Unlock,
  ChevronDown,
  Globe,
} from "lucide-react";
import { BilingualTabs } from "./BilingualTabs";
import { DirectR2Uploader } from "./DirectR2Uploader";
import { RichTextEditor } from "./RichTextEditor";
import { NewsSeoScorecard } from "./NewsSeoScorecard";
import { useToast } from "./ToastProvider";
import { resolvePreviewUrl, slugifyVietnamese } from "@/lib/cdn";

export interface NewsTranslationForm {
  locale: "vi" | "en";
  title: string;
  excerpt: string;
  content: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
}

export interface NewsFormInitial {
  id?: string;
  slug: string;
  categoryId: string;
  coverKey: string;
  authorName: string;
  sourceName: string;
  status: "DRAFT" | "PUBLISHED";
  isFeatured: boolean;
  isPinned: boolean;
  isSponsored: boolean;
  publishedAt: string | null;
  relatedProductIds: string[];
  relatedTourIds: string[];
  translations: NewsTranslationForm[];
}

function emptyNewsTranslation(locale: "vi" | "en"): NewsTranslationForm {
  return {
    locale,
    title: "",
    excerpt: "",
    content: "",
    seoTitle: "",
    seoDescription: "",
    tags: [],
  };
}

export function NewsEditorForm({
  initial,
  categories,
  allProducts,
  allTours,
  cdnBaseUrl,
}: {
  initial?: NewsFormInitial;
  categories: { id: string; name: string }[];
  allProducts: { id: string; name: string }[];
  allTours: { id: string; title: string }[];
  cdnBaseUrl: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const isEdit = Boolean(initial?.id);

  const [slug, setSlug] = useState(initial?.slug || "");
  const [slugManual, setSlugManual] = useState(isEdit);
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId || categories[0]?.id || ""
  );
  const [coverKey, setCoverKey] = useState(initial?.coverKey || "");
  const [authorName, setAuthorName] = useState(
    initial?.authorName || "Ban tổ chức CANTHO GREEN EXPO"
  );
  const [sourceName, setSourceName] = useState(initial?.sourceName || "");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">(
    initial?.status || "DRAFT"
  );
  const [isFeatured, setIsFeatured] = useState(initial?.isFeatured ?? false);
  const [isPinned, setIsPinned] = useState(initial?.isPinned ?? false);
  const [isSponsored, setIsSponsored] = useState(initial?.isSponsored ?? false);
  const [relatedProductIds, setRelatedProductIds] = useState<string[]>(
    initial?.relatedProductIds || []
  );
  const [relatedTourIds, setRelatedTourIds] = useState<string[]>(
    initial?.relatedTourIds || []
  );

  const [vi, setVi] = useState<NewsTranslationForm>(
    initial?.translations.find((t) => t.locale === "vi") ||
      emptyNewsTranslation("vi")
  );
  const [en, setEn] = useState<NewsTranslationForm>(
    initial?.translations.find((t) => t.locale === "en") ||
      emptyNewsTranslation("en")
  );

  const [activeLocale, setActiveLocale] = useState<"vi" | "en">("vi");
  const [seoOpen, setSeoOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const current = activeLocale === "vi" ? vi : en;
  const setCurrent = activeLocale === "vi" ? setVi : setEn;

  const viReady = Boolean(
    vi.title.trim() && vi.excerpt.trim() && vi.content.trim()
  );
  const enReady = Boolean(
    en.title.trim() && en.excerpt.trim() && en.content.trim()
  );

  const stripHtml = (s: string) => s.replace(/<[^>]+>/g, "").trim();
  const fieldErrors = {
    title:
      vi.title.trim().length < 3
        ? "Tiêu đề bài viết (VI) cần tối thiểu 3 ký tự."
        : "",
    excerpt:
      vi.excerpt.trim().length < 5
        ? "Sapo tóm tắt (VI) cần tối thiểu 5 ký tự."
        : "",
    content:
      stripHtml(vi.content).length < 10
        ? "Nội dung bài viết (VI) cần tối thiểu 10 ký tự."
        : "",
    categoryId: !categoryId ? "Vui lòng chọn chuyên mục." : "",
  };
  const hasValidationError = Object.values(fieldErrors).some(Boolean);

  async function handleAutoTranslate() {
    if (!vi.title.trim()) {
      toast.error("Vui lòng nhập tiêu đề tiếng Việt trước khi dịch.");
      return;
    }
    setTranslating(true);
    try {
      const res = await fetch("/api/admin/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: "NewsArticle",
          sourceLocale: "vi",
          targetLocale: "en",
          payload: {
            title: vi.title,
            excerpt: vi.excerpt,
            content: vi.content,
            seoTitle: vi.seoTitle,
            seoDescription: vi.seoDescription,
            tags: vi.tags,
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
        title: t.title || prev.title,
        excerpt: t.excerpt || prev.excerpt,
        content: t.content || prev.content,
        seoTitle: t.seoTitle ?? prev.seoTitle,
        seoDescription: t.seoDescription ?? prev.seoDescription,
        tags: Array.isArray(t.tags) ? t.tags : prev.tags,
      }));
      setActiveLocale("en");
      toast.success("Đã dịch bài viết sang Tiếng Anh (giữ nguyên ảnh & video).");
    } catch {
      toast.error("Lỗi kết nối khi dịch tự động.");
    } finally {
      setTranslating(false);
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

    const finalSlug =
      slug.trim() || slugifyVietnamese(vi.title) || `tin-${Date.now()}`;
    const translations: NewsTranslationForm[] = [vi];
    if (en.title.trim() && en.excerpt.trim() && en.content.trim()) {
      translations.push(en);
    }

    try {
      const url = isEdit ? `/api/admin/news/${initial!.id}` : "/api/admin/news";
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: finalSlug,
          categoryId,
          coverKey: coverKey.trim(),
          authorName: authorName.trim() || "Ban tổ chức CANTHO GREEN EXPO",
          sourceName: sourceName.trim(),
          status,
          isFeatured,
          isPinned,
          isSponsored,
          relatedProductIds,
          relatedTourIds,
          translations,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Không thể lưu bài viết.");
        return;
      }
      toast.success("Đã lưu bài viết.");
      if (!isEdit && data.article?.id) {
        router.push(`/news/${data.article.id}`);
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
    if (!confirm(`Xóa vĩnh viễn bài viết "${vi.title || slug}"?`)) return;
    const res = await fetch(`/api/admin/news/${initial.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast.success("Đã xóa bài viết.");
      router.push("/news");
      router.refresh();
    } else {
      toast.error("Không thể xóa bài viết.");
    }
  }

  const toggleId = (
    id: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eadfd1] bg-white px-5 py-4 shadow-xs">
        <h1 className="text-lg font-bold text-[#1e2a1f] truncate max-w-2xl">
          {isEdit ? vi.title || slug : "Viết bài tin tức mới"}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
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
            <span>{saving ? "Đang lưu..." : "Lưu bài viết"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: Bilingual Editorial Content (7 cols) */}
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

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                Tiêu đề bài viết *
              </label>
              <input
                type="text"
                value={current.title}
                onChange={(e) => {
                  const val = e.target.value;
                  setCurrent((p) => ({ ...p, title: val }));
                  if (activeLocale === "vi" && !slugManual) {
                    setSlug(slugifyVietnamese(val));
                  }
                }}
                className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold outline-none ${
                  activeLocale === "vi" && (submitted || vi.title.length > 0) && fieldErrors.title
                    ? "border-red-400 focus:border-red-500"
                    : "border-[#dccdba] focus:border-[#105000]"
                }`}
              />
              {activeLocale === "vi" && (submitted || vi.title.length > 0) && fieldErrors.title && (
                <p className="mt-1 text-[11px] font-semibold text-red-600">{fieldErrors.title}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                Sapo / Tóm tắt mở bài *
              </label>
              <textarea
                rows={3}
                value={current.excerpt}
                onChange={(e) =>
                  setCurrent((p) => ({ ...p, excerpt: e.target.value }))
                }
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                  activeLocale === "vi" && (submitted || vi.excerpt.length > 0) && fieldErrors.excerpt
                    ? "border-red-400 focus:border-red-500"
                    : "border-[#dccdba] focus:border-[#105000]"
                }`}
              />
              {activeLocale === "vi" && (submitted || vi.excerpt.length > 0) && fieldErrors.excerpt && (
                <p className="mt-1 text-[11px] font-semibold text-red-600">{fieldErrors.excerpt}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                Nội dung bài viết (hỗ trợ ảnh WebP, Video MP4 &amp; YouTube) *
              </label>
              <RichTextEditor
                value={current.content}
                slug={slug || "news"}
                minHeight="280px"
                onChange={(html) =>
                  setCurrent((p) => ({ ...p, content: html }))
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                Thẻ từ khóa (phân cách bằng dấu phẩy)
              </label>
              <input
                type="text"
                value={current.tags.join(", ")}
                onChange={(e) => {
                  const list = e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  setCurrent((p) => ({ ...p, tags: list }));
                }}
                placeholder="Nông nghiệp xanh, Cần Thơ, Đổi mới sáng tạo"
                className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs outline-none focus:border-[#105000]"
              />
            </div>

            {/* Collapsible SEO Panel */}
            <div className="rounded-xl border border-[#eadfd1] bg-[#faf4ee]/70">
              <button
                type="button"
                onClick={() => setSeoOpen((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-bold text-[#105000] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5" />
                  <span>Tùy chỉnh SEO (Tùy chọn — tự động lấy từ tiêu đề &amp; sapo)</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${seoOpen ? "rotate-180" : ""}`}
                />
              </button>
              {seoOpen && (
                <div className="space-y-3 border-t border-[#eadfd1] p-3.5">
                  <NewsSeoScorecard
                    locale={activeLocale}
                    slug={slug || slugifyVietnamese(vi.title)}
                    title={current.title}
                    excerpt={current.excerpt}
                    content={current.content}
                    seoTitle={current.seoTitle}
                    seoDescription={current.seoDescription}
                    tags={current.tags}
                    coverKey={coverKey}
                    categoryName={
                      categories.find((c) => c.id === categoryId)?.name || ""
                    }
                    linkedCount={
                      relatedProductIds.length + relatedTourIds.length
                    }
                    enReady={enReady}
                    onApplySuggestion={(s) =>
                      setCurrent((p) => ({
                        ...p,
                        seoTitle: s.seoTitle || p.seoTitle,
                        seoDescription: s.seoDescription || p.seoDescription,
                        tags: s.tags.length > 0 ? s.tags : p.tags,
                      }))
                    }
                  />
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-semibold text-[#5e6b60]">
                      <span>SEO Title</span>
                      <span>{(current.seoTitle || current.title).length}/65</span>
                    </div>
                    <input
                      type="text"
                      maxLength={120}
                      value={current.seoTitle}
                      onChange={(e) =>
                        setCurrent((p) => ({ ...p, seoTitle: e.target.value }))
                      }
                      placeholder={current.title}
                      className="w-full rounded-lg border border-[#dccdba] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#105000]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-semibold text-[#5e6b60]">
                      <span>Meta Description</span>
                      <span>
                        {(current.seoDescription || current.excerpt).length}/160
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={320}
                      value={current.seoDescription}
                      onChange={(e) =>
                        setCurrent((p) => ({
                          ...p,
                          seoDescription: e.target.value,
                        }))
                      }
                      placeholder={current.excerpt}
                      className="w-full rounded-lg border border-[#dccdba] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#105000]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Publishing, Cover, Cross-Links (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-3.5">
            <h2 className="text-sm font-bold text-[#1e2a1f]">
              Xuất bản &amp; Phân loại
            </h2>

            <div>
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Chuyên mục *
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs font-bold"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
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
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Tác giả / Đơn vị
                </label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Nguồn tin (tùy chọn)
                </label>
                <input
                  type="text"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  placeholder="VD: Sở NN&MT Cần Thơ"
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-[#eadfd1] pt-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#1e2a1f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-[#105000]"
                />
                <span>Đặt làm Tin tiêu điểm (Tin chính to)</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#1e2a1f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="accent-[#105000]"
                />
                <span>Ghim trên dải Thông báo nổi bật</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#1e2a1f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSponsored}
                  onChange={(e) => setIsSponsored(e.target.checked)}
                  className="accent-[#105000]"
                />
                <span>Gắn nhãn Thông tin Đối tác / Dịch vụ</span>
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1e2a1f]">Ảnh bìa bài viết</h2>
            <DirectR2Uploader
              label="Ảnh đại diện (16:10)"
              accept="image/*"
              purpose="image"
              mediaKind="IMAGE"
              slug={slug || "news"}
              prefix="cover"
              autoWebp
              previewUrl={resolvePreviewUrl(coverKey, cdnBaseUrl)}
              onUploaded={(res) => setCoverKey(res.storageKey)}
            />
          </div>

          {/* Internal SEO Cross-Links */}
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1e2a1f]">
              Gắn Sản phẩm 3D liên quan ({relatedProductIds.length})
            </h2>
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {allProducts.map((p) => {
                const checked = relatedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs cursor-pointer ${
                      checked
                        ? "border-[#105000] bg-[#eaf2e1] font-bold text-[#105000]"
                        : "border-[#eadfd1] hover:bg-[#faf4ee]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId(p.id, setRelatedProductIds)}
                      className="accent-[#105000]"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                );
              })}
            </div>

            {allTours.length > 0 && (
              <>
                <h3 className="pt-2 text-xs font-bold text-[#1e2a1f]">
                  Gắn Khu vực Tour 360° ({relatedTourIds.length})
                </h3>
                <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1">
                  {allTours.map((t) => {
                    const checked = relatedTourIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs cursor-pointer ${
                          checked
                            ? "border-[#105000] bg-[#eaf2e1] font-bold text-[#105000]"
                            : "border-[#eadfd1] hover:bg-[#faf4ee]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(t.id, setRelatedTourIds)}
                          className="accent-[#105000]"
                        />
                        <span className="truncate">{t.title}</span>
                      </label>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
