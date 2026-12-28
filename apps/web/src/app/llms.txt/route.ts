import { NextResponse } from "next/server";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";

export const dynamic = "force-dynamic";

const SITE_URL = (
  process.env.SITE_URL || "https://canthogreenexpo.com"
).replace(/\/+$/, "");

export async function GET() {
  const lines: string[] = [
    "# CANTHO GREEN EXPO 2027",
    "",
    "> Official 3D, AR & 360° Digital Exhibition and Editorial Newsroom of Can Tho City, Vietnam.",
    "",
    "## Core Sections",
    `- [Exhibition Home](${SITE_URL}/): Overview of 360° virtual tours, interactive 3D & AR exhibits, and featured news.`,
    `- [News & Press Room](${SITE_URL}/tin-tuc): Official policy updates, green innovation, OCOP business stories, and Can Tho eco-tourism.`,
    `- [XML Sitemap](${SITE_URL}/sitemap.xml): Full index of published exhibits, 360° zones, and news articles.`,
    "",
  ];

  if (isDatabaseConfigured()) {
    try {
      const [categories, latestNews] = await Promise.all([
        prismaReadOnly.newsCategory.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: { translations: true },
        }),
        prismaReadOnly.newsArticle.findMany({
          where: { status: "PUBLISHED" },
          orderBy: { publishedAt: "desc" },
          take: 10,
          include: { translations: true },
        }),
      ]);

      if (categories.length > 0) {
        lines.push("## News Categories");
        for (const c of categories) {
          const en = c.translations.find((t) => t.locale === "en");
          const vi = c.translations.find((t) => t.locale === "vi");
          const label = en?.name || vi?.name || c.slug;
          lines.push(`- [${label}](${SITE_URL}/tin-tuc/chuyen-muc/${c.slug})`);
        }
        lines.push("");
      }

      if (latestNews.length > 0) {
        lines.push("## Recent Published Articles");
        for (const a of latestNews) {
          const en = a.translations.find((t) => t.locale === "en");
          const vi = a.translations.find((t) => t.locale === "vi");
          const title = en?.title || vi?.title || a.slug;
          lines.push(`- [${title}](${SITE_URL}/tin-tuc/${a.slug})`);
        }
        lines.push("");
      }
    } catch {
      // Serve core directory if DB is unavailable
    }
  }

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
