import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ArticleGridCard } from "@/components/NewsPortalView";
import {
  getPublishedNewsByCategory,
  getPublishedNewsCategories,
} from "@/lib/news";
import { getRequestLocale } from "@/lib/i18n";
import { getUiCopy } from "@/lib/ui-copy";
import { SITE_URL, buildAlternates, buildOgImageUrl, safeJsonLd } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const { category } = await getPublishedNewsByCategory(slug, locale, 1, 1);
  if (!category) return { title: "Tin tức — CANTHO GREEN EXPO 2027" };

  const title = `${category.name} — CANTHO GREEN EXPO 2027`;
  const description =
    category.description ||
    (locale === "en"
      ? `Latest articles in ${category.name} from CANTHO GREEN EXPO 2027.`
      : `Tin tức mới nhất chuyên mục ${category.name} tại CANTHO GREEN EXPO 2027.`);

  return {
    title,
    description,
    alternates: buildAlternates(`/tin-tuc/chuyen-muc/${category.slug}`),
    openGraph: {
      title,
      description,
      type: "website",
      url: `${SITE_URL}/tin-tuc/chuyen-muc/${category.slug}`,
      images: [
        {
          url: buildOgImageUrl({
            title: category.name,
            category: "Tin tức CANTHO GREEN EXPO 2027",
          }),
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

export default async function NewsCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page || "1", 10) || 1);
  const locale = await getRequestLocale();
  const copy = getUiCopy(locale).news;

  const [categories, result] = await Promise.all([
    getPublishedNewsCategories(locale),
    getPublishedNewsByCategory(slug, locale, page, 12),
  ]);

  if (!result.category) notFound();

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
        name: result.category.name,
        item: `${SITE_URL}/tin-tuc/chuyen-muc/${result.category.slug}`,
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
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/tin-tuc" className="gv-btn-ghost !py-2 !px-4 text-sm">
              <ArrowLeft className="h-4 w-4" />
              <span>{copy.backToNews}</span>
            </Link>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span
                className="h-6 w-1.5 rounded-full"
                style={{ background: result.category.accentColor }}
              />
              <h1
                className="font-bold tracking-tight"
                style={{
                  fontSize: "clamp(1.75rem, 3.2vw, 2.4rem)",
                  color: "var(--ink)",
                }}
              >
                {result.category.name}
              </h1>
            </div>
            {result.category.description && (
              <p
                className="max-w-3xl text-sm sm:text-[15px]"
                style={{ color: "var(--muted)" }}
              >
                {result.category.description}
              </p>
            )}
          </div>

          <nav className="flex items-center gap-2 overflow-x-auto pb-1">
            <Link
              href="/tin-tuc"
              className="shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold"
              style={{
                background: "var(--surface)",
                borderColor: "var(--line)",
                color: "var(--ink)",
              }}
            >
              {copy.allCategories}
            </Link>
            {categories.map((c) => {
              const active = c.slug === result.category!.slug;
              return (
                <Link
                  key={c.id}
                  href={`/tin-tuc/chuyen-muc/${c.slug}`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold"
                  style={
                    active
                      ? {
                          background: "var(--green)",
                          borderColor: "var(--green)",
                          color: "var(--on-green)",
                        }
                      : {
                          background: "var(--surface)",
                          borderColor: "var(--line)",
                          color: "var(--ink)",
                        }
                  }
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: active ? "#FFCF82" : c.accentColor }}
                  />
                  <span>{c.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {result.articles.length === 0 ? (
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
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.articles.map((item) => (
              <ArticleGridCard key={item.id} item={item} locale={locale} />
            ))}
          </div>
        )}

        {result.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            {page > 1 && (
              <Link
                href={`/tin-tuc/chuyen-muc/${result.category.slug}?page=${page - 1}`}
                className="gv-btn-ghost !py-2 !px-4 text-xs"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{copy.prevPage}</span>
              </Link>
            )}
            <span className="text-xs font-bold" style={{ color: "var(--muted)" }}>
              {page} / {result.totalPages}
            </span>
            {page < result.totalPages && (
              <Link
                href={`/tin-tuc/chuyen-muc/${result.category.slug}?page=${page + 1}`}
                className="gv-btn-ghost !py-2 !px-4 text-xs"
              >
                <span>{copy.nextPage}</span>
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        )}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
