import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewsArticleDetailView } from "@/components/NewsArticleDetailView";
import { getPublishedNewsBySlug } from "@/lib/news";
import { getRequestLocale } from "@/lib/i18n";
import { SITE_URL, buildAlternates, buildOgImageUrl, safeJsonLd } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const { article } = await getPublishedNewsBySlug(slug, locale);
  if (!article) return { title: "Tin tức — CANTHO GREEN EXPO 2027" };

  const title = `${article.seoTitle || article.title} — CANTHO GREEN EXPO 2027`;
  const description = article.seoDescription || article.excerpt;
  const canonical = `${SITE_URL}/tin-tuc/${article.slug}`;
  const ogImage =
    article.coverUrl ||
    buildOgImageUrl({
      title: article.title,
      category: article.categoryName,
    });

  return {
    title,
    description,
    keywords: article.tags.length > 0 ? article.tags : undefined,
    alternates: buildAlternates(`/tin-tuc/${article.slug}`),
    openGraph: {
      title,
      description,
      type: "article",
      url: canonical,
      siteName: "CANTHO GREEN EXPO 2027",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      section: article.categoryName,
      authors: [article.authorName],
      images: [{ url: ogImage, width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function NewsArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const { article, relatedArticles, latestArticles } =
    await getPublishedNewsBySlug(slug, locale);

  if (!article) notFound();

  const canonical = `${SITE_URL}/tin-tuc/${article.slug}`;

  const newsArticleJsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.seoDescription || article.excerpt,
    image: article.coverUrl ? [article.coverUrl] : [`${SITE_URL}/hero-cantho-pavilion.webp`],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    inLanguage: locale === "en" ? "en-US" : "vi-VN",
    articleSection: article.categoryName,
    wordCount: article.wordCount,
    timeRequired: `PT${article.readingMinutes}M`,
    keywords: article.tags.join(", "),
    author: {
      "@type": "Organization",
      name: article.authorName,
    },
    publisher: {
      "@type": "Organization",
      name: "CANTHO GREEN EXPO 2027",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo_ct.webp`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonical,
    },
  };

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
        name: article.categoryName,
        item: `${SITE_URL}/tin-tuc/chuyen-muc/${article.categorySlug}`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: article.title,
        item: canonical,
      },
    ],
  };

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd([newsArticleJsonLd, breadcrumbJsonLd]),
        }}
      />
      <Header locale={locale} />
      <NewsArticleDetailView
        article={article}
        relatedArticles={relatedArticles}
        latestArticles={latestArticles}
        locale={locale}
      />
      <Footer locale={locale} />
    </div>
  );
}
