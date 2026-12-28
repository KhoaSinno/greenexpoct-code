import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Tag } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ArticleGridCard } from "@/components/NewsPortalView";
import { getPublishedNewsByTag } from "@/lib/news";
import { getRequestLocale } from "@/lib/i18n";
import { getUiCopy } from "@/lib/ui-copy";
import { SITE_URL, buildAlternates, safeJsonLd } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tag: string }>;
}): Promise<Metadata> {
  const { tag } = await params;
  const locale = await getRequestLocale();
  const { tagLabel, articles } = await getPublishedNewsByTag(tag, locale);

  const title =
    locale === "en"
      ? `#${tagLabel} — News & Articles | CANTHO GREEN EXPO 2027`
      : `Chủ đề #${tagLabel} — Tin tức CANTHO GREEN EXPO 2027`;
  const description =
    locale === "en"
      ? `Articles tagged with ${tagLabel} at CANTHO GREEN EXPO 2027.`
      : `Tổng hợp bài viết về chủ đề ${tagLabel} tại CANTHO GREEN EXPO 2027.`;

  return {
    title,
    description,
    alternates: buildAlternates(`/tin-tuc/tag/${tag}`),
    // Prevent thin-content SEO index bloat when a tag has fewer than 2 articles
    robots: {
      index: articles.length >= 2,
      follow: true,
    },
  };
}

export default async function NewsTagPage({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag } = await params;
  const locale = await getRequestLocale();
  const copy = getUiCopy(locale).news;
  const { tagLabel, articles } = await getPublishedNewsByTag(tag, locale);

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: locale === "en" ? "Home" : "Trang chủ",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: locale === "en" ? "News" : "Tin tức",
        item: `${SITE_URL}/tin-tuc`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `#${tagLabel}`,
        item: `${SITE_URL}/tin-tuc/tag/${tag}`,
      },
    ],
  };

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <Header locale={locale} />
      <main className="gv-wrap flex-1 py-8 md:py-10 space-y-7">
        <div
          className="border-b pb-6 space-y-4"
          style={{ borderColor: "var(--line)" }}
        >
          <Link href="/tin-tuc" className="gv-btn-ghost !py-2 !px-4 text-sm">
            <ArrowLeft className="h-4 w-4" />
            <span>{copy.backToNews}</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Tag className="h-6 w-6" style={{ color: "var(--green)" }} />
            <h1
              className="font-extrabold tracking-tight"
              style={{
                fontSize: "clamp(1.65rem, 3vw, 2.25rem)",
                color: "var(--ink)",
              }}
            >
              #{tagLabel}
            </h1>
            <span
              className="rounded-full px-3 py-0.5 text-xs font-bold"
              style={{
                background: "var(--surface-2)",
                color: "var(--muted)",
              }}
            >
              {articles.length} {locale === "en" ? "articles" : "bài viết"}
            </span>
          </div>
        </div>

        {articles.length === 0 ? (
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
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((item) => (
              <ArticleGridCard key={item.id} item={item} locale={locale} />
            ))}
          </div>
        )}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
