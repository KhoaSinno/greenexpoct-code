"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Clock,
  Search,
  Sparkles,
} from "lucide-react";
import type { Locale } from "@greenexpo/contracts/locale";
import type { NewsPortalData, PublicNewsCard } from "@/lib/news";
import { getUiCopy } from "@/lib/ui-copy";
import { NewsCoverFallback } from "./HomepageNewsSection";

function formatDate(iso: string, locale: Locale): string {
  try {
    return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function NewsPortalView({
  data,
  locale = "vi",
}: {
  data: NewsPortalData;
  locale?: Locale;
}) {
  const copy = getUiCopy(locale).news;
  const [search, setSearch] = useState("");

  const allFlat = useMemo(() => {
    const map = new Map<string, PublicNewsCard>();
    if (data.hero) map.set(data.hero.id, data.hero);
    for (const a of data.sideStories) map.set(a.id, a);
    for (const a of data.latest) map.set(a.id, a);
    for (const g of data.byCategory) {
      for (const a of g.articles) map.set(a.id, a);
    }
    return Array.from(map.values());
  }, [data]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return allFlat.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.categoryName.toLowerCase().includes(q)
    );
  }, [allFlat, search]);

  return (
    <main className="flex-1 py-8 md:py-10">
      <div className="gv-wrap space-y-8">
        {/* Masthead Header */}
        <div
          className="border-b pb-6 space-y-4"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="gv-ey">{copy.eyebrow}</span>
              <h1
                className="font-bold tracking-tight"
                style={{
                  fontSize: "clamp(1.85rem, 3.6vw, 2.65rem)",
                  color: "var(--ink)",
                }}
              >
                {copy.portalTitle}
              </h1>
              <p
                className="max-w-2xl text-sm sm:text-[15px]"
                style={{ color: "var(--muted)" }}
              >
                {copy.portalSubtitle}
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full rounded-full border py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-[var(--green)]"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line-2)",
                  color: "var(--ink)",
                }}
              />
            </div>
          </div>

          {/* Horizontal Category Bar */}
          <nav
            aria-label="Chuyên mục tin tức"
            className="flex items-center gap-2 overflow-x-auto pb-1"
          >
            <Link
              href="/tin-tuc"
              className="shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition"
              style={{
                background: "var(--green)",
                color: "var(--on-green)",
              }}
            >
              {copy.allCategories}
            </Link>
            {data.categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/tin-tuc/chuyen-muc/${cat.slug}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--green)]"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line)",
                  color: "var(--ink)",
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: cat.accentColor }}
                />
                <span>{cat.name}</span>
              </Link>
            ))}
          </nav>
        </div>

        {/* Live Search Results Mode */}
        {searchResults ? (
          <section className="space-y-4">
            <p className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
              {locale === "en"
                ? `Found ${searchResults.length} matching articles`
                : `Tìm thấy ${searchResults.length} bài viết phù hợp`}
            </p>
            {searchResults.length === 0 ? (
              <div
                className="rounded-2xl border p-10 text-center text-sm"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line)",
                  color: "var(--muted)",
                }}
              >
                {copy.empty}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {searchResults.map((item) => (
                  <ArticleGridCard key={item.id} item={item} locale={locale} />
                ))}
              </div>
            )}
          </section>
        ) : !data.hero ? (
          <div
            className="rounded-2xl border p-12 text-center text-sm"
            style={{
              background: "var(--surface)",
              borderColor: "var(--line)",
              color: "var(--muted)",
            }}
          >
            {copy.empty}
          </div>
        ) : (
          <>
            {/* Pinned Highlights Ticker Strip */}
            {data.pinned.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-2.5 text-xs"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line)",
                }}
              >
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider"
                  style={{
                    background: "var(--green)",
                    color: "var(--on-green)",
                  }}
                >
                  <Sparkles className="h-3 w-3 text-[#FFCF82]" />
                  <span>{copy.breakingLabel}</span>
                </span>
                <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                  {data.pinned.slice(0, 3).map((p) => (
                    <Link
                      key={p.id}
                      href={`/tin-tuc/${p.slug}`}
                      className="line-clamp-1 font-semibold hover:underline"
                      style={{ color: "var(--ink)" }}
                    >
                      • {p.title}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* HERO NEWSROOM SPLIT: 1 Big Cover Left + 4 Recent Right */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Link
                href={`/tin-tuc/${data.hero.slug}`}
                className="group lg:col-span-7 xl:col-span-8 flex flex-col overflow-hidden rounded-[22px] border transition-all duration-300 hover:-translate-y-0.5"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line)",
                  boxShadow: "var(--shadow)",
                }}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#002A15]">
                  {data.hero.coverUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={data.hero.coverUrl}
                      alt={data.hero.title}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <NewsCoverFallback categoryName={data.hero.categoryName} />
                  )}
                  <div className="absolute left-4 top-4 flex items-center gap-2">
                    <span
                      className="rounded-full px-3 py-1 text-xs font-bold text-white shadow-sm"
                      style={{ background: data.hero.categoryColor }}
                    >
                      {data.hero.categoryName}
                    </span>
                    {data.hero.isSponsored && (
                      <span className="rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-xs">
                        {copy.partnerBadge}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 sm:p-7 space-y-3">
                  <div className="space-y-3">
                    <h2
                      className="text-xl sm:text-2xl lg:text-[28px] font-bold leading-tight tracking-tight transition-colors group-hover:text-[var(--green)]"
                      style={{ color: "var(--ink)" }}
                    >
                      {data.hero.title}
                    </h2>
                    <p
                      className="line-clamp-3 text-sm sm:text-[15.5px] leading-relaxed"
                      style={{ color: "var(--muted)" }}
                    >
                      {data.hero.excerpt}
                    </p>
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-3 pt-2 text-xs font-medium"
                    style={{ color: "var(--muted)" }}
                  >
                    <span className="font-semibold" style={{ color: "var(--ink)" }}>
                      {data.hero.authorName}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(data.hero.publishedAt, locale)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {copy.readingTime(data.hero.readingMinutes)}
                    </span>
                  </div>
                </div>
              </Link>

              {/* Right Column: Recent News Vertical List */}
              <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                  <h2
                    className="text-sm font-extrabold uppercase tracking-wider"
                    style={{ color: "var(--green)" }}
                  >
                    {copy.recentHeading}
                  </h2>
                </div>
                <div className="flex flex-1 flex-col justify-between gap-3">
                  {data.sideStories.map((item) => (
                    <CompactSideCard key={item.id} item={item} locale={locale} />
                  ))}
                </div>
              </div>
            </section>

            {/* Latest 3-Column Grid (if > 5 articles) */}
            {data.latest.length > 0 && (
              <section
                className="border-t pt-8 space-y-5"
                style={{ borderColor: "var(--line)" }}
              >
                <h2
                  className="text-lg sm:text-xl font-bold tracking-tight"
                  style={{ color: "var(--ink)" }}
                >
                  {copy.latestHeading}
                </h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {data.latest.map((item) => (
                    <ArticleGridCard key={item.id} item={item} locale={locale} />
                  ))}
                </div>
              </section>
            )}

            {/* Per-Category Editorial Blocks (Vietnamese Newspaper Style) */}
            {data.byCategory.map(({ category, articles }) => {
              const lead = articles[0];
              const rest = articles.slice(1, 5);
              if (!lead) return null;

              return (
                <section
                  key={category.id}
                  className="border-t pt-8 space-y-5"
                  style={{ borderColor: "var(--line)" }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-5 w-1.5 rounded-full"
                        style={{ background: category.accentColor }}
                      />
                      <h2
                        className="text-lg sm:text-xl font-bold tracking-tight"
                        style={{ color: "var(--ink)" }}
                      >
                        {category.name}
                      </h2>
                    </div>
                    <Link
                      href={`/tin-tuc/chuyen-muc/${category.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold hover:underline"
                      style={{ color: "var(--green)" }}
                    >
                      <span>{copy.viewMore}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {rest.length === 0 ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      <ArticleGridCard item={lead} locale={locale} />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      <div className="lg:col-span-6">
                        <ArticleGridCard item={lead} locale={locale} large />
                      </div>
                      <div className="lg:col-span-6 flex flex-col gap-3">
                        {rest.map((item) => (
                          <CompactSideCard
                            key={item.id}
                            item={item}
                            locale={locale}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </>
        )}
      </div>
    </main>
  );
}

export function ArticleGridCard({
  item,
  locale = "vi",
  large = false,
}: {
  item: PublicNewsCard;
  locale?: Locale;
  large?: boolean;
}) {
  const copy = getUiCopy(locale).news;

  return (
    <Link
      href={`/tin-tuc/${item.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-[20px] border transition-all duration-300 hover:-translate-y-0.5"
      style={{
        background: "var(--surface)",
        borderColor: "var(--line)",
        boxShadow: "var(--shadow)",
      }}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#002A15]">
        {item.coverUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={item.coverUrl}
            alt={item.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <NewsCoverFallback categoryName={item.categoryName} />
        )}
        <span
          className="absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
          style={{ background: item.categoryColor }}
        >
          {item.categoryName}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 space-y-2.5">
        <div className="space-y-2">
          <h3
            className={`${
              large ? "text-lg sm:text-xl" : "text-[15.5px]"
            } line-clamp-2 font-bold leading-snug transition-colors group-hover:text-[var(--green)]`}
            style={{ color: "var(--ink)" }}
          >
            {item.title}
          </h3>
          <p
            className={`${
              large ? "line-clamp-3 text-sm" : "line-clamp-2 text-xs sm:text-[13px]"
            } leading-relaxed`}
            style={{ color: "var(--muted)" }}
          >
            {item.excerpt}
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-2 pt-1 text-[11px]"
          style={{ color: "var(--muted)" }}
        >
          <span>{formatDate(item.publishedAt, locale)}</span>
          <span>·</span>
          <span>{copy.readingTime(item.readingMinutes)}</span>
          {item.isSponsored && (
            <>
              <span>·</span>
              <span className="font-semibold">{copy.partnerBadge}</span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

function CompactSideCard({
  item,
  locale,
}: {
  item: PublicNewsCard;
  locale: Locale;
}) {
  const copy = getUiCopy(locale).news;
  return (
    <Link
      href={`/tin-tuc/${item.slug}`}
      className="group flex gap-3.5 rounded-[16px] border p-3 transition-all duration-200 hover:-translate-y-0.5"
      style={{
        background: "var(--surface)",
        borderColor: "var(--line)",
      }}
    >
      <div className="h-20 w-28 sm:h-22 sm:w-32 shrink-0 overflow-hidden rounded-[12px] bg-[#002A15]">
        {item.coverUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={item.coverUrl}
            alt={item.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          />
        ) : (
          <NewsCoverFallback categoryName={item.categoryName} compact />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: item.categoryColor }}
            />
            <span
              className="truncate text-[10.5px] font-bold uppercase tracking-wide"
              style={{ color: "var(--green)" }}
            >
              {item.categoryName}
            </span>
          </div>
          <h3
            className="line-clamp-2 text-[13.5px] font-bold leading-snug transition-colors group-hover:text-[var(--green)]"
            style={{ color: "var(--ink)" }}
          >
            {item.title}
          </h3>
        </div>
        <div
          className="flex items-center gap-2 text-[11px]"
          style={{ color: "var(--muted)" }}
        >
          <span>{formatDate(item.publishedAt, locale)}</span>
          <span>·</span>
          <span>{copy.readingTime(item.readingMinutes)}</span>
        </div>
      </div>
    </Link>
  );
}
