"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Share2,
  User,
  Box,
  Compass,
  Tag,
  ListTree,
  ChevronDown,
} from "lucide-react";
import type { Locale } from "@greenexpo/contracts/locale";
import type { PublicNewsCard, PublicNewsDetail } from "@/lib/news";
import { getUiCopy } from "@/lib/ui-copy";
import { containsHtmlMarkup } from "@/lib/sanitize-html";
import { RichContentRenderer } from "./RichContentRenderer";
import { NewsCoverFallback } from "./HomepageNewsSection";
import { ReadingProgressBar } from "./ReadingProgressBar";

function slugifyTagClient(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatDateTime(iso: string, locale: Locale): string {
  try {
    return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function NewsArticleDetailView({
  article,
  relatedArticles,
  latestArticles,
  locale = "vi",
}: {
  article: PublicNewsDetail;
  relatedArticles: PublicNewsCard[];
  latestArticles: PublicNewsCard[];
  locale?: Locale;
}) {
  const copy = getUiCopy(locale).news;
  const [copied, setCopied] = useState(false);
  const [tocOpen, setTocOpen] = useState(true);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: article.title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareOnFacebook = () => {
    const u = encodeURIComponent(window.location.href);
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      "_blank",
      "noopener,noreferrer,width=620,height=520"
    );
  };

  const shareOnZalo = () => {
    const u = encodeURIComponent(window.location.href);
    window.open(
      `https://zalo.me/share?url=${u}`,
      "_blank",
      "noopener,noreferrer,width=620,height=560"
    );
  };

  return (
    <main className="gv-wrap flex-1 py-7 md:py-10">
      <ReadingProgressBar />
      {/* Breadcrumb + Back */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/tin-tuc" className="gv-btn-ghost !py-2 !px-4 text-sm">
          <ArrowLeft className="h-4 w-4" />
          <span>{copy.backToNews}</span>
        </Link>

        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-sm font-semibold"
          style={{ color: "var(--green)" }}
        >
          <Link href="/" className="hover:underline">
            {locale === "en" ? "Home" : "Trang chủ"}
          </Link>
          <span style={{ color: "var(--muted)" }}>/</span>
          <Link href="/tin-tuc" className="hover:underline">
            {locale === "en" ? "News" : "Tin tức"}
          </Link>
          <span style={{ color: "var(--muted)" }}>/</span>
          <Link
            href={`/tin-tuc/chuyen-muc/${article.categorySlug}`}
            className="hover:underline"
          >
            {article.categoryName}
          </Link>
        </nav>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* MAIN ARTICLE (8 cols) */}
        <article
          className="lg:col-span-8 rounded-[24px] border p-5 sm:p-8 space-y-6"
          style={{
            background: "var(--surface)",
            borderColor: "var(--line)",
            boxShadow: "var(--shadow)",
          }}
        >
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/tin-tuc/chuyen-muc/${article.categorySlug}`}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
                style={{ background: article.categoryColor }}
              >
                {article.categoryName}
              </Link>
              {article.isSponsored && (
                <span
                  className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{
                    borderColor: "var(--line-2)",
                    color: "var(--muted)",
                  }}
                >
                  {copy.partnerBadge}
                </span>
              )}
            </div>

            <h1
              className="font-bold leading-[1.18] tracking-tight"
              style={{
                fontSize: "clamp(1.65rem, 3.2vw, 2.35rem)",
                color: "var(--ink)",
              }}
            >
              {article.title}
            </h1>

            {/* E-E-A-T Byline */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-y py-3 text-xs"
              style={{
                borderColor: "var(--line)",
                color: "var(--muted)",
              }}
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span
                  className="inline-flex items-center gap-1.5 font-bold"
                  style={{ color: "var(--ink)" }}
                >
                  <User className="h-3.5 w-3.5" style={{ color: "var(--green)" }} />
                  {article.authorName}
                </span>
                {article.sourceName && (
                  <span>
                    {copy.sourceLabel}: <strong>{article.sourceName}</strong>
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  <time dateTime={article.publishedAt}>
                    {formatDateTime(article.publishedAt, locale)}
                  </time>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {copy.readingTime(article.readingMinutes)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={shareOnFacebook}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors hover:border-[var(--green)] cursor-pointer"
                  style={{ borderColor: "var(--line-2)", color: "var(--ink)" }}
                >
                  Facebook
                </button>
                <button
                  type="button"
                  onClick={shareOnZalo}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors hover:border-[var(--green)] cursor-pointer"
                  style={{ borderColor: "var(--line-2)", color: "var(--ink)" }}
                >
                  Zalo
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold transition-colors hover:border-[var(--green)] cursor-pointer"
                  style={{
                    borderColor: "var(--line-2)",
                    color: "var(--ink)",
                  }}
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{copied ? copy.copied : copy.share}</span>
                </button>
              </div>
            </div>

            {/* Editorial Sapo / Lead */}
            <p
              className="text-base sm:text-[17px] font-semibold leading-relaxed"
              style={{ color: "var(--ink)" }}
            >
              {article.excerpt}
            </p>
          </header>

          {/* Cover Image (LCP Priority) */}
          {article.coverUrl && (
            <div
              className="overflow-hidden rounded-[18px] border bg-[#002A15]"
              style={{ borderColor: "var(--line)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.coverUrl}
                alt={article.title}
                fetchPriority="high"
                className="w-full h-auto max-h-[520px] object-cover"
              />
            </div>
          )}

          {/* Auto Table of Contents (TOC) when >= 2 headings */}
          {article.toc.length >= 2 && (
            <nav
              aria-label={locale === "en" ? "Table of contents" : "Mục lục bài viết"}
              className="rounded-2xl border p-4"
              style={{
                background: "var(--surface-2)",
                borderColor: "var(--line)",
              }}
            >
              <button
                type="button"
                onClick={() => setTocOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                style={{ color: "var(--green)" }}
              >
                <span className="inline-flex items-center gap-2">
                  <ListTree className="h-4 w-4" />
                  <span>
                    {locale === "en" ? "In This Article" : "Mục lục bài viết"}
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    tocOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {tocOpen && (
                <ol className="mt-3 space-y-1.5 text-sm">
                  {article.toc.map((item) => (
                    <li
                      key={item.id}
                      className={item.level === 3 ? "pl-4" : ""}
                    >
                      <a
                        href={`#${item.id}`}
                        className="inline-block font-semibold transition-colors hover:underline"
                        style={{ color: "var(--ink)" }}
                      >
                        {item.level === 3 ? "– " : "• "}
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </nav>
          )}

          {/* Rich Media Article Body (Phase 7: WebP Lightbox, R2 MP4, YT/Vimeo Facade) */}
          <div className="pt-1">
            {containsHtmlMarkup(article.content) ? (
              <RichContentRenderer
                html={article.content}
                className="text-[16px] sm:text-[16.5px] leading-[1.8]"
              />
            ) : (
              <p
                className="whitespace-pre-line text-[16px] leading-[1.8]"
                style={{ color: "var(--ink)" }}
              >
                {article.content}
              </p>
            )}
          </div>

          {/* Clickable Tags (Topical Cluster Links) */}
          {article.tags.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-2 border-t pt-5"
              style={{ borderColor: "var(--line)" }}
            >
              <Tag className="h-3.5 w-3.5" style={{ color: "var(--muted)" }} />
              {article.tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/tin-tuc/tag/${slugifyTagClient(tag)}`}
                  className="rounded-full px-3 py-1 text-xs font-semibold transition-colors hover:bg-[var(--green)] hover:text-white"
                  style={{
                    background: "var(--surface-2)",
                    color: "var(--ink)",
                  }}
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}

          {/* Cross-Linked 3D Products & 360° Tours (SEO Internal Linking Hub) */}
          {(article.relatedProducts.length > 0 ||
            article.relatedTours.length > 0) && (
            <section
              className="space-y-4 border-t pt-6"
              style={{ borderColor: "var(--line)" }}
            >
              {article.relatedProducts.length > 0 && (
                <div className="space-y-3">
                  <h2
                    className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider"
                    style={{ color: "var(--green)" }}
                  >
                    <Box className="h-4 w-4" />
                    <span>{copy.relatedProductsTitle}</span>
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {article.relatedProducts.map((p) => (
                      <Link
                        key={p.slug}
                        href={`/san-pham/${p.slug}`}
                        className="group flex items-center gap-3 rounded-2xl border p-3 transition-colors hover:border-[var(--green)]"
                        style={{
                          background: "var(--surface-2)",
                          borderColor: "var(--line)",
                        }}
                      >
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.image}
                            alt={p.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0">
                          <p
                            className="truncate text-xs font-bold"
                            style={{ color: "var(--green)" }}
                          >
                            3D · AR · {p.categoryLabel}
                          </p>
                          <p
                            className="line-clamp-2 text-sm font-bold"
                            style={{ color: "var(--ink)" }}
                          >
                            {p.name}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {article.relatedTours.length > 0 && (
                <div className="space-y-3">
                  <h2
                    className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider"
                    style={{ color: "var(--green)" }}
                  >
                    <Compass className="h-4 w-4" />
                    <span>{copy.relatedToursTitle}</span>
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {article.relatedTours.map((t) => (
                      <Link
                        key={t.id}
                        href={`/trai-nghiem-360/${t.id}`}
                        className="group flex items-center gap-3 rounded-2xl border p-3 transition-colors hover:border-[var(--green)]"
                        style={{
                          background: "var(--surface-2)",
                          borderColor: "var(--line)",
                        }}
                      >
                        <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-[#002A15]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={t.thumbnail}
                            alt={t.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0">
                          <p
                            className="text-[11px] font-bold uppercase"
                            style={{ color: "var(--green)" }}
                          >
                            Tour 360°
                          </p>
                          <p
                            className="line-clamp-2 text-sm font-bold"
                            style={{ color: "var(--ink)" }}
                          >
                            {t.title}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </article>

        {/* STICKY SIDEBAR (4 cols): Same Category + Latest */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[80px] space-y-6">
          {relatedArticles.length > 0 && (
            <div
              className="rounded-[20px] border p-5 space-y-4"
              style={{
                background: "var(--surface)",
                borderColor: "var(--line)",
              }}
            >
              <h2
                className="text-sm font-extrabold uppercase tracking-wider"
                style={{ color: "var(--green)" }}
              >
                {copy.sameCategoryTitle}
              </h2>
              <div className="space-y-3.5">
                {relatedArticles.map((item) => (
                  <SidebarNewsItem key={item.id} item={item} />
                ))}
              </div>
            </div>
          )}

          {latestArticles.length > 0 && (
            <div
              className="rounded-[20px] border p-5 space-y-4"
              style={{
                background: "var(--surface)",
                borderColor: "var(--line)",
              }}
            >
              <h2
                className="text-sm font-extrabold uppercase tracking-wider"
                style={{ color: "var(--green)" }}
              >
                {copy.recentHeading}
              </h2>
              <div className="space-y-3.5">
                {latestArticles.map((item) => (
                  <SidebarNewsItem key={item.id} item={item} />
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}

function SidebarNewsItem({ item }: { item: PublicNewsCard }) {
  return (
    <Link
      href={`/tin-tuc/${item.slug}`}
      className="group flex gap-3 items-start"
    >
      <div className="h-16 w-22 shrink-0 overflow-hidden rounded-[10px] bg-[#002A15]">
        {item.coverUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={item.coverUrl}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <NewsCoverFallback categoryName={item.categoryName} compact />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <span
          className="block truncate text-[10px] font-bold uppercase tracking-wider"
          style={{ color: "var(--green)" }}
        >
          {item.categoryName}
        </span>
        <h3
          className="line-clamp-2 text-xs font-bold leading-snug group-hover:text-[var(--green)]"
          style={{ color: "var(--ink)" }}
        >
          {item.title}
        </h3>
      </div>
    </Link>
  );
}
