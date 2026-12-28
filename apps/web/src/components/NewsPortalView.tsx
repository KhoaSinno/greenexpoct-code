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

  // Separate rich categories (>= 4 articles -> full-width editorial block)
  // from compact categories (1-3 articles -> balanced 2-column newspaper boxes, zero dead space)
  const richCategories = data.byCategory.filter((g) => g.articles.length >= 4);
  const compactCategories = data.byCategory.filter((g) => g.articles.length < 4);

  return (
    <main className="flex-1 py-7 md:py-9">
      <div className="gv-wrap space-y-7">
        {/* Masthead Header */}
        <div
          className="border-b pb-5 space-y-4"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="gv-ey">{copy.eyebrow}</span>
              <h1
                className="font-extrabold tracking-tight leading-[1.12]"
                style={{
                  fontSize: "clamp(2rem, 3.8vw, 2.85rem)",
                  color: "var(--ink)",
                }}
              >
                {copy.portalTitle}
              </h1>
              <p
                className="max-w-2xl text-[15px] sm:text-base leading-relaxed"
                style={{ color: "var(--muted)" }}
              >
                {copy.portalSubtitle}
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full rounded-full border py-2.5 pl-11 pr-4 text-sm outline-none transition-colors focus:border-[var(--green)]"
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
              className="shrink-0 rounded-full px-4 py-2 text-[14px] font-bold transition-all duration-200 hover:scale-[1.02] active:scale-95"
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
                className="inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-[14px] font-semibold transition-all duration-200 hover:scale-[1.02] hover:border-[var(--green)] active:scale-95"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line)",
                  color: "var(--ink)",
                }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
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
                className="rounded-2xl border p-10 text-center text-base"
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
            className="rounded-2xl border p-12 text-center text-base"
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
                className="flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 text-[13.5px]"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line)",
                }}
              >
                <span
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider"
                  style={{
                    background: "var(--green)",
                    color: "var(--on-green)",
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FFCF82]" />
                  <span>{copy.breakingLabel}</span>
                </span>
                <div className="flex flex-1 flex-wrap items-center gap-x-5 gap-y-1">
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

            {/* HERO NEWSROOM SPLIT: 1 Big Cover Left (7 cols) + Dense Newspaper Sidebar Right (5 cols) */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
              <Link
                href={`/tin-tuc/${data.hero.slug}`}
                className="group lg:col-span-7 flex flex-col overflow-hidden rounded-[22px] border transition-all duration-300 hover:-translate-y-0.5"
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
                      className="rounded-full px-3.5 py-1 text-xs font-bold text-white shadow-sm"
                      style={{ background: data.hero.categoryColor }}
                    >
                      {data.hero.categoryName}
                    </span>
                    {data.hero.isSponsored && (
                      <span className="rounded-full bg-black/70 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                        {copy.partnerBadge}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6 space-y-3.5">
                  <div className="space-y-3">
                    <h2
                      className="text-2xl sm:text-[26px] lg:text-[29px] font-extrabold leading-[1.22] tracking-tight transition-colors group-hover:text-[var(--green)]"
                      style={{ color: "var(--ink)" }}
                    >
                      {data.hero.title}
                    </h2>
                    <p
                      className="line-clamp-3 text-[15px] sm:text-[16px] leading-relaxed"
                      style={{ color: "var(--muted)" }}
                    >
                      {data.hero.excerpt}
                    </p>
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-3 pt-2 text-[13px] font-medium"
                    style={{ color: "var(--muted)" }}
                  >
                    <span className="font-bold" style={{ color: "var(--ink)" }}>
                      {data.hero.authorName}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(data.hero.publishedAt, locale)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {copy.readingTime(data.hero.readingMinutes)}
                    </span>
                  </div>
                </div>
              </Link>

              {/* Right Column: Unified Crisp Newspaper Feed (Zero Awkward Vertical Gaps) */}
              <div
                className="lg:col-span-5 flex flex-col overflow-hidden rounded-[22px] border"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line)",
                  boxShadow: "var(--shadow)",
                }}
              >
                <div
                  className="flex items-center justify-between border-b px-5 py-3.5"
                  style={{ borderColor: "var(--line)" }}
                >
                  <h2
                    className="text-sm font-extrabold uppercase tracking-wider"
                    style={{ color: "var(--green)" }}
                  >
                    {copy.recentHeading}
                  </h2>
                  <span
                    className="text-xs font-semibold"
                    style={{ color: "var(--muted)" }}
                  >
                    {data.sideStories.length} {locale === "en" ? "stories" : "tin mới"}
                  </span>
                </div>

                <div
                  className="flex flex-1 flex-col divide-y"
                  style={{ borderColor: "var(--line)" }}
                >
                  {data.sideStories.map((item) => (
                    <Link
                      key={item.id}
                      href={`/tin-tuc/${item.slug}`}
                      className="group flex flex-1 items-center gap-4 px-5 py-4 transition-colors hover:bg-[var(--surface-2)]/60"
                      style={{ borderColor: "var(--line)" }}
                    >
                      <div className="h-22 w-32 sm:h-24 sm:w-36 shrink-0 overflow-hidden rounded-[12px] bg-[#002A15]">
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
                          <NewsCoverFallback
                            categoryName={item.categoryName}
                            compact
                          />
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: item.categoryColor }}
                          />
                          <span
                            className="truncate text-xs font-bold uppercase tracking-wide"
                            style={{ color: "var(--green)" }}
                          >
                            {item.categoryName}
                          </span>
                        </div>
                        <h3
                          className="line-clamp-2 text-[15.5px] sm:text-base font-bold leading-snug transition-colors group-hover:text-[var(--green)]"
                          style={{ color: "var(--ink)" }}
                        >
                          {item.title}
                        </h3>
                        <div
                          className="flex items-center gap-2 text-xs"
                          style={{ color: "var(--muted)" }}
                        >
                          <span>{formatDate(item.publishedAt, locale)}</span>
                          <span>·</span>
                          <span>{copy.readingTime(item.readingMinutes)}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            {/* Latest 3-Column Grid (only renders when >= 3 extra stories so there is never an awkward 1-card row) */}
            {data.latest.length >= 3 && (
              <section
                className="border-t pt-8 space-y-5"
                style={{ borderColor: "var(--line)" }}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-6 w-1.5 rounded-full"
                    style={{ background: "var(--green)" }}
                  />
                  <h2
                    className="text-xl sm:text-2xl font-extrabold tracking-tight"
                    style={{ color: "var(--ink)" }}
                  >
                    {copy.latestHeading}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {data.latest.map((item) => (
                    <ArticleGridCard key={item.id} item={item} locale={locale} />
                  ))}
                </div>
              </section>
            )}

            {/* Full-Width Category Blocks (for categories with >= 4 articles) */}
            {richCategories.map(({ category, articles }) => {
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
                        className="h-6 w-1.5 rounded-full"
                        style={{ background: category.accentColor }}
                      />
                      <h2
                        className="text-xl sm:text-2xl font-extrabold tracking-tight"
                        style={{ color: "var(--ink)" }}
                      >
                        {category.name}
                      </h2>
                    </div>
                    <Link
                      href={`/tin-tuc/chuyen-muc/${category.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-bold hover:underline"
                      style={{ color: "var(--green)" }}
                    >
                      <span>{copy.viewMore}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
                    <div className="lg:col-span-6">
                      <ArticleGridCard item={lead} locale={locale} large />
                    </div>
                    <div
                      className="lg:col-span-6 flex flex-col overflow-hidden rounded-[20px] border divide-y"
                      style={{
                        background: "var(--surface)",
                        borderColor: "var(--line)",
                      }}
                    >
                      {rest.map((item) => (
                        <CompactSideCard
                          key={item.id}
                          item={item}
                          locale={locale}
                        />
                      ))}
                    </div>
                  </div>
                </section>
              );
            })}

            {/* Balanced 2-Column Editorial Category Grid (for categories with 1-3 articles: ZERO empty dead space!) */}
            {compactCategories.length > 0 && (
              <section
                className="border-t pt-8 space-y-6"
                style={{ borderColor: "var(--line)" }}
              >
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {compactCategories.map(({ category, articles }) => {
                    const lead = articles[0];
                    const sub = articles.slice(1, 3);
                    if (!lead) return null;

                    return (
                      <div
                        key={category.id}
                        className="flex flex-col overflow-hidden rounded-[22px] border"
                        style={{
                          background: "var(--surface)",
                          borderColor: "var(--line)",
                          boxShadow: "var(--shadow)",
                        }}
                      >
                        {/* Category Box Header */}
                        <div
                          className="flex items-center justify-between border-b px-5 py-3.5"
                          style={{ borderColor: "var(--line)" }}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-5 w-1.5 rounded-full"
                              style={{ background: category.accentColor }}
                            />
                            <h2
                              className="text-lg font-extrabold tracking-tight"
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

                        {/* Lead Article (Horizontal Split inside the Box) */}
                        <Link
                          href={`/tin-tuc/${lead.slug}`}
                          className="group grid grid-cols-1 sm:grid-cols-12 gap-4 p-5 transition-colors hover:bg-[var(--surface-2)]/50"
                        >
                          <div className="sm:col-span-5 aspect-[16/10] sm:aspect-[4/3] overflow-hidden rounded-[14px] bg-[#002A15]">
                            {lead.coverUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={lead.coverUrl}
                                alt={lead.title}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                              />
                            ) : (
                              <NewsCoverFallback
                                categoryName={category.name}
                              />
                            )}
                          </div>
                          <div className="sm:col-span-7 flex flex-col justify-between gap-2">
                            <div className="space-y-2">
                              <h3
                                className="line-clamp-3 text-[17px] font-bold leading-snug transition-colors group-hover:text-[var(--green)]"
                                style={{ color: "var(--ink)" }}
                              >
                                {lead.title}
                              </h3>
                              <p
                                className="line-clamp-2 text-[14px] leading-relaxed"
                                style={{ color: "var(--muted)" }}
                              >
                                {lead.excerpt}
                              </p>
                            </div>
                            <div
                              className="flex flex-wrap items-center gap-2 text-xs"
                              style={{ color: "var(--muted)" }}
                            >
                              <span>{formatDate(lead.publishedAt, locale)}</span>
                              <span>·</span>
                              <span>{copy.readingTime(lead.readingMinutes)}</span>
                              {lead.isSponsored && (
                                <>
                                  <span>·</span>
                                  <span className="font-semibold">
                                    {copy.partnerBadge}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </Link>

                        {/* Additional compact headline links if category has 2-3 stories */}
                        {sub.length > 0 && (
                          <div
                            className="border-t divide-y px-5"
                            style={{ borderColor: "var(--line)" }}
                          >
                            {sub.map((s) => (
                              <Link
                                key={s.id}
                                href={`/tin-tuc/${s.slug}`}
                                className="block py-3 text-[14.5px] font-semibold leading-snug transition-colors hover:text-[var(--green)]"
                                style={{
                                  color: "var(--ink)",
                                  borderColor: "var(--line)",
                                }}
                              >
                                • {s.title}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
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
          className="absolute left-3.5 top-3.5 rounded-full px-3 py-1 text-xs font-bold text-white"
          style={{ background: item.categoryColor }}
        >
          {item.categoryName}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5 space-y-3">
        <div className="space-y-2">
          <h3
            className={`${
              large ? "text-xl sm:text-[22px]" : "text-[17px] sm:text-lg"
            } line-clamp-2 font-bold leading-snug transition-colors group-hover:text-[var(--green)]`}
            style={{ color: "var(--ink)" }}
          >
            {item.title}
          </h3>
          <p
            className={`${
              large ? "line-clamp-3 text-[15px]" : "line-clamp-2 text-sm"
            } leading-relaxed`}
            style={{ color: "var(--muted)" }}
          >
            {item.excerpt}
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-2 pt-1 text-xs"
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
      className="group flex flex-1 items-center gap-4 px-5 py-4 transition-colors hover:bg-[var(--surface-2)]/60"
      style={{ borderColor: "var(--line)" }}
    >
      <div className="h-22 w-32 shrink-0 overflow-hidden rounded-[12px] bg-[#002A15]">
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

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: item.categoryColor }}
          />
          <span
            className="truncate text-xs font-bold uppercase tracking-wide"
            style={{ color: "var(--green)" }}
          >
            {item.categoryName}
          </span>
        </div>
        <h3
          className="line-clamp-2 text-[15.5px] font-bold leading-snug transition-colors group-hover:text-[var(--green)]"
          style={{ color: "var(--ink)" }}
        >
          {item.title}
        </h3>
        <div
          className="flex items-center gap-2 text-xs"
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
