import { cache } from "react";
import type { Locale } from "@greenexpo/contracts/locale";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";
import { getCachedWithLock } from "@greenexpo/db/redis";
import { resolveMediaUrl } from "@greenexpo/storage";
import { containsHtmlMarkup, sanitizeRichText } from "@/lib/sanitize-html";
import {
  PRODUCTS,
  getProductBySlug as getStaticProductBySlug,
  type ProductCategory,
  type ProductItem,
} from "@/data/products";
import {
  TOUR_360_SCENES,
  getTourSceneById as getStaticTourSceneById,
  type TourHotspotStep,
  type TourMetric,
  type TourScene,
  type TourStoryBlock,
} from "@/data/site";

const CATALOG_TTL_SECONDS = 1800; // 30 minutes (invalidated immediately on admin publish)

/**
 * Strip heavy detail-only fields (rich HTML story, traceability steps, full TTS script)
 * before passing products into Homepage Client Components to shrink RSC HTML payload.
 */
export function toHomepageProductCards(items: ProductItem[]): ProductItem[] {
  return items.map((p) => ({
    ...p,
    story: "",
    ttsScript: "",
    producer: "",
    moq: "",
    certification: "",
    traceabilityCode: "",
    traceabilitySteps: [],
  }));
}

/**
 * Strip heavy detail-only fields (rich HTML intro, story blocks, hotspot steps)
 * before passing 360° scenes into Homepage Client Components.
 */
export function toHomepageTourCards(scenes: TourScene[]): TourScene[] {
  return scenes.map((s) => ({
    ...s,
    intro: "",
    storyLead: "",
    storyBlocks: [],
    steps: [],
    metrics: [],
    ttsScript: "",
    relatedProductSlugs: [],
  }));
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

function mapDbProductToItem(
  row: {
    slug: string;
    category: string;
    categoryColor: string;
    verified: boolean;
    traceabilityCode: string;
    posterKey: string;
    glbMasterKey: string;
    glbMobileKey: string | null;
    usdzKey: string | null;
    glbMeta: unknown;
    translations: {
      locale: string;
      name: string;
      categoryLabel: string;
      origin: string;
      verifiedLabel: string;
      summary: string;
      story: string;
      producer: string;
      moq: string;
      certification: string;
      traceabilitySteps: unknown;
      ttsScript: string;
      ttsAudioKey: string | null;
    }[];
  },
  locale: Locale
): ProductItem | null {
  const t = pickTranslation(row.translations, locale);
  if (!t) return null;

  const meta = (row.glbMeta ?? {}) as {
    triangles?: string | number;
    dimensions?: string;
    format?: string;
  };
  const steps = Array.isArray(t.traceabilitySteps)
    ? (t.traceabilitySteps as { step: string; detail: string }[])
    : [];

  return {
    slug: row.slug,
    name: t.name,
    category: (["craft", "agri", "heritage", "eco"].includes(row.category)
      ? row.category
      : "craft") as Exclude<ProductCategory, "all">,
    categoryLabel: t.categoryLabel,
    categoryColor: row.categoryColor || "var(--forest)",
    origin: t.origin,
    verified: row.verified,
    verifiedLabel: t.verifiedLabel,
    image: resolveMediaUrl(row.posterKey),
    summary: t.summary,
    story: containsHtmlMarkup(t.story)
      ? sanitizeRichText(t.story, process.env.MEDIA_CDN_BASE_URL)
      : t.story,
    ttsScript: t.ttsScript,
    ttsAudioUrl: t.ttsAudioKey ? resolveMediaUrl(t.ttsAudioKey) : undefined,
    producer: t.producer,
    moq: t.moq,
    certification: t.certification,
    traceabilityCode: row.traceabilityCode,
    traceabilitySteps: steps,
    glb: resolveMediaUrl(row.glbMasterKey),
    glbMobile: row.glbMobileKey ? resolveMediaUrl(row.glbMobileKey) : undefined,
    usdz: row.usdzKey ? resolveMediaUrl(row.usdzKey) : undefined,
    glbInfo: {
      triangles:
        typeof meta.triangles === "number"
          ? meta.triangles.toLocaleString(locale === "en" ? "en-US" : "vi-VN")
          : meta.triangles || (locale === "en" ? "High fidelity" : "Độ nét cao"),
      dimensions:
        meta.dimensions ||
        (locale === "en" ? "Standard exhibition scale" : "Kích thước tiêu chuẩn"),
      format:
        locale === "en" ? "Mobile & Desktop" : "Điện thoại & Máy tính",
    },
  };
}

export const getPublishedProducts = cache(
  async (locale: Locale = "vi"): Promise<ProductItem[]> => {
    if (!isDatabaseConfigured()) return PRODUCTS;

    return getCachedWithLock({
      key: `ctge:catalog:products:${locale}`,
      ttlSeconds: CATALOG_TTL_SECONDS,
      fetcher: async () => {
        try {
          const rows = await prismaReadOnly.product.findMany({
            where: { status: "PUBLISHED" },
            orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
            include: { translations: true },
          });
          if (rows.length === 0) return PRODUCTS;
          return rows
            .map((r) => mapDbProductToItem(r, locale))
            .filter((item): item is ProductItem => item !== null);
        } catch {
          return PRODUCTS;
        }
      },
    });
  }
);

export const getPublishedProductBySlug = cache(
  async (slug: string, locale: Locale = "vi"): Promise<ProductItem | undefined> => {
    if (!isDatabaseConfigured()) return getStaticProductBySlug(slug);

    return getCachedWithLock({
      key: `ctge:catalog:product:${slug}:${locale}`,
      ttlSeconds: CATALOG_TTL_SECONDS,
      fetcher: async () => {
        try {
          const row = await prismaReadOnly.product.findFirst({
            where: { slug, status: "PUBLISHED" },
            include: { translations: true },
          });
          if (row) {
            const mapped = mapDbProductToItem(row, locale);
            if (mapped) return mapped;
          }
          return getStaticProductBySlug(slug);
        } catch {
          return getStaticProductBySlug(slug);
        }
      },
    });
  }
);

export const getPublishedTourScenes = cache(
  async (locale: Locale = "vi"): Promise<TourScene[]> => {
    if (!isDatabaseConfigured()) return TOUR_360_SCENES;

    return getCachedWithLock({
      key: `ctge:catalog:tours:${locale}`,
      ttlSeconds: CATALOG_TTL_SECONDS,
      fetcher: async () => {
        try {
          const rows = await prismaReadOnly.tourScene.findMany({
            where: { status: "PUBLISHED" },
            orderBy: [{ sortOrder: "asc" }, { number: "asc" }],
            include: {
              translations: true,
              productLinks: {
                orderBy: { sortOrder: "asc" },
                include: { product: { select: { slug: true } } },
              },
            },
          });
          if (rows.length === 0) return TOUR_360_SCENES;

          return rows
            .map((row): TourScene | null => {
              const t = pickTranslation(row.translations, locale);
              if (!t) return null;
              return {
                id: row.slug,
                number: row.number,
                title: t.title,
                tagline: t.tagline,
                location: t.location,
                zone: t.zone,
                zoneColor: row.zoneColor,
                thumbnail: resolveMediaUrl(row.thumbnailKey),
                tourUrl: resolveMediaUrl(row.tourEntryKey),
                description: t.description,
                intro: containsHtmlMarkup(t.intro)
                  ? sanitizeRichText(t.intro, process.env.MEDIA_CDN_BASE_URL)
                  : t.intro,
                storyLead: t.storyLead,
                storyBlocks: Array.isArray(t.storyBlocks)
                  ? (t.storyBlocks as unknown as TourStoryBlock[])
                  : [],
                steps: Array.isArray(t.steps)
                  ? (t.steps as unknown as TourHotspotStep[])
                  : [],
                metrics: Array.isArray(t.metrics)
                  ? (t.metrics as unknown as TourMetric[])
                  : [],
                ttsScript: t.ttsScript,
                ttsAudioUrl: t.ttsAudioKey
                  ? resolveMediaUrl(t.ttsAudioKey)
                  : undefined,
                relatedProductSlugs: row.productLinks.map((l) => l.product.slug),
              };
            })
            .filter((s): s is TourScene => s !== null);
        } catch {
          return TOUR_360_SCENES;
        }
      },
    });
  }
);

export const getPublishedTourSceneById = cache(
  async (id: string, locale: Locale = "vi"): Promise<TourScene | undefined> => {
    if (!isDatabaseConfigured()) return getStaticTourSceneById(id);

    return getCachedWithLock({
      key: `ctge:catalog:tour:${id}:${locale}`,
      ttlSeconds: CATALOG_TTL_SECONDS,
      fetcher: async () => {
        try {
          const row = await prismaReadOnly.tourScene.findFirst({
            where: { slug: id, status: "PUBLISHED" },
            include: {
              translations: true,
              productLinks: {
                orderBy: { sortOrder: "asc" },
                include: { product: { select: { slug: true } } },
              },
            },
          });
          if (!row) return getStaticTourSceneById(id);
          const t = pickTranslation(row.translations, locale);
          if (!t) return getStaticTourSceneById(id);
          return {
            id: row.slug,
            number: row.number,
            title: t.title,
            tagline: t.tagline,
            location: t.location,
            zone: t.zone,
            zoneColor: row.zoneColor,
            thumbnail: resolveMediaUrl(row.thumbnailKey),
            tourUrl: resolveMediaUrl(row.tourEntryKey),
            description: t.description,
            intro: containsHtmlMarkup(t.intro)
              ? sanitizeRichText(t.intro, process.env.MEDIA_CDN_BASE_URL)
              : t.intro,
            storyLead: t.storyLead,
            storyBlocks: Array.isArray(t.storyBlocks)
              ? (t.storyBlocks as unknown as TourStoryBlock[])
              : [],
            steps: Array.isArray(t.steps)
              ? (t.steps as unknown as TourHotspotStep[])
              : [],
            metrics: Array.isArray(t.metrics)
              ? (t.metrics as unknown as TourMetric[])
              : [],
            ttsScript: t.ttsScript,
            ttsAudioUrl: t.ttsAudioKey
              ? resolveMediaUrl(t.ttsAudioKey)
              : undefined,
            relatedProductSlugs: row.productLinks.map((l) => l.product.slug),
          } satisfies TourScene;
        } catch {
          return getStaticTourSceneById(id);
        }
      },
    });
  }
);
