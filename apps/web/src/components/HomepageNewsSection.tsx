import Link from "next/link";
import { ArrowRight, Calendar, Clock, Newspaper } from "lucide-react";
import type { Locale } from "@greenexpo/contracts/locale";
import type { PublicNewsCard } from "@/lib/news";
import { getUiCopy } from "@/lib/ui-copy";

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

export function NewsCoverFallback({
  categoryName,
  compact = false,
}: {
  categoryName: string;
  compact?: boolean;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#002A15] via-[#0A3A14] to-[#105000] p-4 text-center">
      <Newspaper
        className={`${compact ? "h-6 w-6" : "h-10 w-10"} text-[#FFCF82]/85`}
      />
      {!compact && (
        <span className="mt-2 font-cond text-xs font-bold uppercase tracking-widest text-[#C6EA8F]">
          {categoryName}
        </span>
      )}
    </div>
  );
}

export function HomepageNewsSection({
  hero,
  side,
  locale = "vi",
}: {
  hero: PublicNewsCard | null;
  side: PublicNewsCard[];
  locale?: Locale;
}) {
  if (!hero) return null;
  const copy = getUiCopy(locale).news;

  return (
    <section
      id="tin-tuc"
      className="border-t py-14 md:py-16"
      style={{
        borderColor: "var(--line)",
        background: "var(--bg)",
      }}
    >
      <div className="gv-wrap space-y-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="gv-ey">{copy.eyebrow}</span>
            <h2
              className="font-bold tracking-tight"
              style={{
                fontSize: "clamp(1.65rem, 3vw, 2.25rem)",
                color: "var(--ink)",
              }}
            >
              {copy.homeHeading}
            </h2>
          </div>

          <Link
            href="/tin-tuc"
            className="gv-btn-soft inline-flex items-center gap-2 text-sm"
          >
            <span>{copy.homeViewAll}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Classic Vietnamese Newsroom Split: 1 Big Cover Left + 4 Compact Right */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Big Lead Story */}
          <Link
            href={`/tin-tuc/${hero.slug}`}
            className="group lg:col-span-7 flex flex-col overflow-hidden rounded-[22px] border transition-all duration-300 hover:-translate-y-0.5"
            style={{
              background: "var(--surface)",
              borderColor: "var(--line)",
              boxShadow: "var(--shadow)",
            }}
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#002A15]">
              {hero.coverUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={hero.coverUrl}
                  alt={hero.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              ) : (
                <NewsCoverFallback categoryName={hero.categoryName} />
              )}
              <span
                className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white shadow-sm backdrop-blur-xs"
                style={{ background: hero.categoryColor }}
              >
                {hero.categoryName}
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-between p-5 sm:p-6 space-y-3">
              <div className="space-y-2.5">
                <h3
                  className="text-2xl sm:text-[26px] font-extrabold leading-[1.22] tracking-tight transition-colors group-hover:text-[var(--green)]"
                  style={{ color: "var(--ink)" }}
                >
                  {hero.title}
                </h3>
                <p
                  className="line-clamp-3 text-[15px] sm:text-base leading-relaxed"
                  style={{ color: "var(--muted)" }}
                >
                  {hero.excerpt}
                </p>
              </div>

              <div
                className="flex flex-wrap items-center gap-3 pt-2 text-[13px] font-medium"
                style={{ color: "var(--muted)" }}
              >
                <span className="font-bold" style={{ color: "var(--ink)" }}>
                  {hero.authorName}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDate(hero.publishedAt, locale)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {copy.readingTime(hero.readingMinutes)}
                </span>
              </div>
            </div>
          </Link>

          {/* Right: Unified Dense Newspaper Feed (Zero Gaps) */}
          <div
            className="lg:col-span-5 flex flex-col overflow-hidden rounded-[22px] border divide-y"
            style={{
              background: "var(--surface)",
              borderColor: "var(--line)",
              boxShadow: "var(--shadow)",
            }}
          >
            {side.map((item) => (
              <Link
                key={item.id}
                href={`/tin-tuc/${item.slug}`}
                className="group flex flex-1 items-center gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--surface-2)]/60"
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
                    <NewsCoverFallback
                      categoryName={item.categoryName}
                      compact
                    />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2 w-2 rounded-full shrink-0"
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
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
