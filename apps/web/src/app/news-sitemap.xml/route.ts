import { NextResponse } from "next/server";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";
import { SITE_URL, escapeXml } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const urls: string[] = [];

  if (isDatabaseConfigured()) {
    try {
      const rows = await prismaReadOnly.newsArticle.findMany({
        where: { status: "PUBLISHED" },
        orderBy: [{ publishedAt: "desc" }],
        take: 100,
        include: {
          translations: { where: { locale: "vi" } },
        },
      });

      for (const row of rows) {
        const vi = row.translations[0];
        if (!vi?.title) continue;
        const pubDate = (row.publishedAt ?? row.createdAt).toISOString();
        const loc = `${SITE_URL}/tin-tuc/${row.slug}`;
        const keywords = Array.isArray(vi.tags)
          ? (vi.tags as string[]).join(", ")
          : "";

        urls.push(
          [
            "  <url>",
            `    <loc>${escapeXml(loc)}</loc>`,
            "    <news:news>",
            "      <news:publication>",
            "        <news:name>CANTHO GREEN EXPO 2027</news:name>",
            "        <news:language>vi</news:language>",
            "      </news:publication>",
            `      <news:publication_date>${escapeXml(pubDate)}</news:publication_date>`,
            `      <news:title>${escapeXml(vi.title)}</news:title>`,
            ...(keywords
              ? [`      <news:keywords>${escapeXml(keywords)}</news:keywords>`]
              : []),
            "    </news:news>",
            "  </url>",
          ].join("\n")
        );
      }
    } catch {
      // Serve valid empty urlset gracefully if DB is temporarily unreachable
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
    ...urls,
    "</urlset>",
  ].join("\n");

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
