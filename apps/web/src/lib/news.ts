import { cache } from "react";
import type { Locale } from "@greenexpo/contracts/locale";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";
import {
  getBufferedNewsViews,
  getCachedWithLock,
  incrementNewsViewCount,
} from "@greenexpo/db/redis";
import { resolveMediaUrl } from "@greenexpo/storage";
import {
  containsHtmlMarkup,
  injectHeadingAnchorsAndExtractToc,
  sanitizeRichText,
  type TocItem,
} from "@/lib/sanitize-html";

const NEWS_TTL_SECONDS = 1800; // 30 minutes (invalidated immediately on admin publish)

export interface PublicNewsCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  accentColor: string;
  articleCount: number;
}

export interface PublicNewsCard {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string;
  categorySlug: string;
  categoryName: string;
  categoryColor: string;
  authorName: string;
  sourceName: string;
  isFeatured: boolean;
  isPinned: boolean;
  isSponsored: boolean;
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
}

export interface PublicNewsDetail extends PublicNewsCard {
  content: string;
  toc: TocItem[];
  wordCount: number;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  viewCount: number;
  relatedProducts: {
    slug: string;
    name: string;
    categoryLabel: string;
    image: string;
  }[];
  relatedTours: {
    id: string;
    title: string;
    tagline: string;
    thumbnail: string;
  }[];
}

export interface NewsPortalData {
  categories: PublicNewsCategory[];
  pinned: PublicNewsCard[];
  hero: PublicNewsCard | null;
  sideStories: PublicNewsCard[];
  latest: PublicNewsCard[];
  byCategory: {
    category: PublicNewsCategory;
    articles: PublicNewsCard[];
  }[];
}

function pickTranslation<T extends { locale: string }>(
  list: T[],
  locale: Locale
): T | undefined {
  return (
    list.find((t) => t.locale === locale) ||
    list.find((t) => t.locale === "vi") ||
    list[0]
  );
}

export function estimateReadingMinutes(htmlOrText: string): number {
  const plain = htmlOrText.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const words = plain ? plain.split(" ").length : 0;
  return Math.max(1, Math.round(words / 200));
}

function mapCard(
  row: {
    id: string;
    slug: string;
    coverKey: string;
    authorName: string;
    sourceName: string;
    isFeatured: boolean;
    isPinned: boolean;
    isSponsored: boolean;
    publishedAt: Date | null;
    updatedAt: Date;
    createdAt: Date;
    category: {
      slug: string;
      accentColor: string;
      translations: { locale: string; name: string }[];
    };
    translations: {
      locale: string;
      title: string;
      excerpt: string;
      content: string;
    }[];
  },
  locale: Locale
): PublicNewsCard | null {
  const t = pickTranslation(row.translations, locale);
  if (!t) return null;
  const catT = pickTranslation(row.category.translations, locale);
  const pub = row.publishedAt ?? row.createdAt;
  return {
    id: row.id,
    slug: row.slug,
    title: t.title,
    excerpt: t.excerpt,
    coverUrl: row.coverKey ? resolveMediaUrl(row.coverKey) : "",
    categorySlug: row.category.slug,
    categoryName: catT?.name || row.category.slug,
    categoryColor: row.category.accentColor || "#105000",
    authorName: row.authorName,
    sourceName: row.sourceName,
    isFeatured: row.isFeatured,
    isPinned: row.isPinned,
    isSponsored: row.isSponsored,
    publishedAt: pub.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    readingMinutes: estimateReadingMinutes(t.content),
  };
}

export const getPublishedNewsCategories = cache(
  async (locale: Locale = "vi"): Promise<PublicNewsCategory[]> => {
    if (!isDatabaseConfigured()) return [];

    return getCachedWithLock({
      key: `ctge:news:categories:${locale}`,
      ttlSeconds: NEWS_TTL_SECONDS,
      fetcher: async () => {
        try {
          const rows = await prismaReadOnly.newsCategory.findMany({
            where: { isActive: true },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            include: {
              translations: true,
              _count: {
                select: {
                  articles: { where: { status: "PUBLISHED" } },
                },
              },
            },
          });
          return rows.map((c) => {
            const t = pickTranslation(c.translations, locale);
            return {
              id: c.id,
              slug: c.slug,
              name: t?.name || c.slug,
              description: t?.description || "",
              accentColor: c.accentColor,
              articleCount: c._count.articles,
            };
          });
        } catch {
          return [];
        }
      },
    });
  }
);

export const getHomepageFeaturedNews = cache(
  async (
    locale: Locale = "vi"
  ): Promise<{ hero: PublicNewsCard | null; side: PublicNewsCard[] }> => {
    if (!isDatabaseConfigured()) return { hero: null, side: [] };

    return getCachedWithLock({
      key: `ctge:news:home:${locale}`,
      ttlSeconds: NEWS_TTL_SECONDS,
      fetcher: async () => {
        try {
          const rows = await prismaReadOnly.newsArticle.findMany({
            where: { status: "PUBLISHED" },
            orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
            take: 5,
            include: {
              category: { include: { translations: true } },
              translations: true,
            },
          });
          const cards = rows
            .map((r) => mapCard(r, locale))
            .filter((c): c is PublicNewsCard => c !== null);
          return {
            hero: cards[0] ?? null,
            side: cards.slice(1, 5),
          };
        } catch {
          return { hero: null, side: [] };
        }
      },
    });
  }
);

export const getNewsPortalData = cache(
  async (locale: Locale = "vi"): Promise<NewsPortalData> => {
    if (!isDatabaseConfigured()) {
      return {
        categories: [],
        pinned: [],
        hero: null,
        sideStories: [],
        latest: [],
        byCategory: [],
      };
    }

    return getCachedWithLock({
      key: `ctge:news:portal:${locale}`,
      ttlSeconds: NEWS_TTL_SECONDS,
      fetcher: async () => {
        try {
          const [categories, rows] = await Promise.all([
            getPublishedNewsCategories(locale),
            prismaReadOnly.newsArticle.findMany({
              where: { status: "PUBLISHED" },
              orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
              take: 48,
              include: {
                category: { include: { translations: true } },
                translations: true,
              },
            }),
          ]);

          const allCards = rows
            .map((r) => mapCard(r, locale))
            .filter((c): c is PublicNewsCard => c !== null);

          const pinned = allCards.filter((c) => c.isPinned).slice(0, 6);
          const hero =
            allCards.find((c) => c.isFeatured) ?? allCards[0] ?? null;
          const withoutHero = hero
            ? allCards.filter((c) => c.id !== hero.id)
            : allCards;
          const sideStories = withoutHero.slice(0, 4);
          const latest = withoutHero.slice(4, 10);

          const byCategory = categories
            .map((category) => ({
              category,
              articles: allCards
                .filter((a) => a.categorySlug === category.slug)
                .slice(0, 5),
            }))
            .filter((group) => group.articles.length > 0);

          return {
            categories,
            pinned,
            hero,
            sideStories,
            latest,
            byCategory,
          };
        } catch {
          return {
            categories: [],
            pinned: [],
            hero: null,
            sideStories: [],
            latest: [],
            byCategory: [],
          };
        }
      },
    });
  }
);

export const getPublishedNewsByCategory = cache(
  async (
    categorySlug: string,
    locale: Locale = "vi",
    page = 1,
    pageSize = 12
  ): Promise<{
    category: PublicNewsCategory | null;
    articles: PublicNewsCard[];
    total: number;
    totalPages: number;
  }> => {
    if (!isDatabaseConfigured()) {
      return { category: null, articles: [], total: 0, totalPages: 1 };
    }

    const safePage = Math.max(1, page);
    return getCachedWithLock({
      key: `ctge:news:cat:${categorySlug}:${locale}:p${safePage}`,
      ttlSeconds: NEWS_TTL_SECONDS,
      fetcher: async () => {
        try {
          const cat = await prismaReadOnly.newsCategory.findFirst({
            where: { slug: categorySlug, isActive: true },
            include: { translations: true },
          });
          if (!cat) {
            return { category: null, articles: [], total: 0, totalPages: 1 };
          }
          const [total, rows] = await Promise.all([
            prismaReadOnly.newsArticle.count({
              where: { categoryId: cat.id, status: "PUBLISHED" },
            }),
            prismaReadOnly.newsArticle.findMany({
              where: { categoryId: cat.id, status: "PUBLISHED" },
              orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
              skip: (safePage - 1) * pageSize,
              take: pageSize,
              include: {
                category: { include: { translations: true } },
                translations: true,
              },
            }),
          ]);
          const catT = pickTranslation(cat.translations, locale);
          return {
            category: {
              id: cat.id,
              slug: cat.slug,
              name: catT?.name || cat.slug,
              description: catT?.description || "",
              accentColor: cat.accentColor,
              articleCount: total,
            },
            articles: rows
              .map((r) => mapCard(r, locale))
              .filter((c): c is PublicNewsCard => c !== null),
            total,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
          };
        } catch {
          return { category: null, articles: [], total: 0, totalPages: 1 };
        }
      },
    });
  }
);

export const getPublishedNewsBySlug = cache(
  async (
    slug: string,
    locale: Locale = "vi"
  ): Promise<{
    article: PublicNewsDetail | null;
    relatedArticles: PublicNewsCard[];
    latestArticles: PublicNewsCard[];
  }> => {
    if (!isDatabaseConfigured()) {
      return { article: null, relatedArticles: [], latestArticles: [] };
    }

    const data = await getCachedWithLock({
      key: `ctge:news:article:${slug}:${locale}`,
      ttlSeconds: NEWS_TTL_SECONDS,
      fetcher: async () => {
        try {
          const row = await prismaReadOnly.newsArticle.findFirst({
            where: { slug, status: "PUBLISHED" },
            include: {
              category: { include: { translations: true } },
              translations: true,
              productLinks: {
                orderBy: { sortOrder: "asc" },
                include: {
                  product: { include: { translations: true } },
                },
              },
              tourLinks: {
                orderBy: { sortOrder: "asc" },
                include: {
                  tourScene: { include: { translations: true } },
                },
              },
            },
          });
          if (!row) {
            return { article: null, relatedArticles: [], latestArticles: [] };
          }

          const base = mapCard(row, locale);
          const t = pickTranslation(row.translations, locale);
          if (!base || !t) {
            return { article: null, relatedArticles: [], latestArticles: [] };
          }

          const sanitizedContent = containsHtmlMarkup(t.content)
            ? sanitizeRichText(t.content, {
                cdnBaseUrl: process.env.MEDIA_CDN_BASE_URL,
                isSponsored: row.isSponsored,
              })
            : t.content;
          const { html: anchoredContent, toc } = containsHtmlMarkup(
            sanitizedContent
          )
            ? injectHeadingAnchorsAndExtractToc(sanitizedContent)
            : { html: sanitizedContent, toc: [] };
          const plainWords = anchoredContent
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          const wordCount = plainWords ? plainWords.split(" ").length : 0;

          const relatedProducts = row.productLinks
            .filter((l) => l.product.status === "PUBLISHED")
            .map((l) => {
              const pt = pickTranslation(l.product.translations, locale);
              return {
                slug: l.product.slug,
                name: pt?.name || l.product.slug,
                categoryLabel: pt?.categoryLabel || "",
                image: resolveMediaUrl(l.product.posterKey),
              };
            });

          const relatedTours = row.tourLinks
            .filter((l) => l.tourScene.status === "PUBLISHED")
            .map((l) => {
              const tt = pickTranslation(l.tourScene.translations, locale);
              return {
                id: l.tourScene.slug,
                title: tt?.title || l.tourScene.slug,
                tagline: tt?.tagline || "",
                thumbnail: resolveMediaUrl(l.tourScene.thumbnailKey),
              };
            });

          const [sameCatRows, latestRows] = await Promise.all([
            prismaReadOnly.newsArticle.findMany({
              where: {
                categoryId: row.categoryId,
                status: "PUBLISHED",
                NOT: { id: row.id },
              },
              orderBy: [{ publishedAt: "desc" }],
              take: 4,
              include: {
                category: { include: { translations: true } },
                translations: true,
              },
            }),
            prismaReadOnly.newsArticle.findMany({
              where: {
                status: "PUBLISHED",
                NOT: { id: row.id },
              },
              orderBy: [{ publishedAt: "desc" }],
              take: 5,
              include: {
                category: { include: { translations: true } },
                translations: true,
              },
            }),
          ]);

          const article: PublicNewsDetail = {
            ...base,
            content: anchoredContent,
            toc,
            wordCount,
            seoTitle: t.seoTitle || t.title,
            seoDescription: t.seoDescription || t.excerpt,
            tags: Array.isArray(t.tags) ? (t.tags as string[]) : [],
            viewCount: row.viewCount,
            relatedProducts,
            relatedTours,
          };

          return {
            article,
            relatedArticles: sameCatRows
              .map((r) => mapCard(r, locale))
              .filter((c): c is PublicNewsCard => c !== null),
            latestArticles: latestRows
              .map((r) => mapCard(r, locale))
              .filter((c): c is PublicNewsCard => c !== null),
          };
        } catch {
          return { article: null, relatedArticles: [], latestArticles: [] };
        }
      },
    });

    if (data.article) {
      // Non-blocking Redis view counter
      void incrementNewsViewCount(data.article.id);
      const buffered = await getBufferedNewsViews(data.article.id);
      return {
        ...data,
        article: {
          ...data.article,
          viewCount: data.article.viewCount + buffered,
        },
      };
    }

    return data;
  }
);

export function slugifyTag(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const getPublishedNewsByTag = cache(
  async (
    tagSlug: string,
    locale: Locale = "vi"
  ): Promise<{ tagLabel: string; articles: PublicNewsCard[] }> => {
    if (!isDatabaseConfigured()) return { tagLabel: tagSlug, articles: [] };

    return getCachedWithLock({
      key: `ctge:news:tag:${tagSlug}:${locale}`,
      ttlSeconds: NEWS_TTL_SECONDS,
      fetcher: async () => {
        try {
          const rows = await prismaReadOnly.newsArticle.findMany({
            where: { status: "PUBLISHED" },
            orderBy: [{ publishedAt: "desc" }],
            take: 200,
            include: {
              category: { include: { translations: true } },
              translations: true,
            },
          });

          let resolvedLabel = tagSlug;
          const matched: PublicNewsCard[] = [];

          for (const row of rows) {
            const t = pickTranslation(row.translations, locale);
            if (!t) continue;
            const tags = Array.isArray(t.tags) ? (t.tags as string[]) : [];
            const found = tags.find((tg) => slugifyTag(tg) === tagSlug);
            if (found) {
              if (resolvedLabel === tagSlug) resolvedLabel = found;
              const card = mapCard(row, locale);
              if (card) matched.push(card);
            }
          }

          return { tagLabel: resolvedLabel, articles: matched };
        } catch {
          return { tagLabel: tagSlug, articles: [] };
        }
      },
    });
  }
);
