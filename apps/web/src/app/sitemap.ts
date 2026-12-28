import type { MetadataRoute } from "next";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";

export const dynamic = "force-dynamic";

const SITE_URL = (
  process.env.SITE_URL || "https://canthogreenexpo.com"
).replace(/\/+$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/tin-tuc`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.9,
    },
  ];

  if (!isDatabaseConfigured()) return entries;

  try {
    const [products, tours, categories, articles] = await Promise.all([
      prismaReadOnly.product.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, updatedAt: true },
      }),
      prismaReadOnly.tourScene.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, updatedAt: true },
      }),
      prismaReadOnly.newsCategory.findMany({
        where: { isActive: true },
        select: { slug: true, updatedAt: true },
      }),
      prismaReadOnly.newsArticle.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, updatedAt: true, publishedAt: true },
        orderBy: { publishedAt: "desc" },
        take: 2000,
      }),
    ]);

    for (const p of products) {
      entries.push({
        url: `${SITE_URL}/san-pham/${p.slug}`,
        lastModified: p.updatedAt,
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }

    for (const t of tours) {
      entries.push({
        url: `${SITE_URL}/trai-nghiem-360/${t.slug}`,
        lastModified: t.updatedAt,
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }

    for (const c of categories) {
      entries.push({
        url: `${SITE_URL}/tin-tuc/chuyen-muc/${c.slug}`,
        lastModified: c.updatedAt,
        changeFrequency: "daily",
        priority: 0.8,
      });
    }

    for (const a of articles) {
      entries.push({
        url: `${SITE_URL}/tin-tuc/${a.slug}`,
        lastModified: a.updatedAt || a.publishedAt || now,
        changeFrequency: "weekly",
        priority: 0.75,
      });
    }
  } catch {
    // Return base entries gracefully if DB is temporarily unreachable
  }

  return entries;
}
