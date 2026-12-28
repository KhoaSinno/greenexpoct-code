import { NextResponse } from "next/server";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";
import { SITE_URL, escapeXml } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const items: string[] = [];

  if (isDatabaseConfigured()) {
    try {
      const rows = await prismaReadOnly.newsArticle.findMany({
        where: { status: "PUBLISHED" },
        orderBy: [{ publishedAt: "desc" }],
        take: 50,
        include: {
          category: { include: { translations: { where: { locale: "vi" } } } },
          translations: { where: { locale: "vi" } },
        },
      });

      for (const row of rows) {
        const vi = row.translations[0];
        if (!vi?.title) continue;
        const catName = row.category.translations[0]?.name || row.category.slug;
        const link = `${SITE_URL}/tin-tuc/${row.slug}`;
        const pubDate = (row.publishedAt ?? row.createdAt).toUTCString();

        items.push(
          [
            "    <item>",
            `      <title>${escapeXml(vi.title)}</title>`,
            `      <link>${escapeXml(link)}</link>`,
            `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
            `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
            `      <category>${escapeXml(catName)}</category>`,
            `      <description>${escapeXml(vi.excerpt || "")}</description>`,
            "    </item>",
          ].join("\n")
        );
      }
    } catch {
      // Serve valid RSS channel gracefully
    }
  }

  const rss = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>CANTHO GREEN EXPO 2027 — Tin tức &amp; Sự kiện</title>",
    `    <link>${escapeXml(`${SITE_URL}/tin-tuc`)}</link>`,
    `    <atom:link href="${escapeXml(`${SITE_URL}/tin-tuc/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    "    <description>Cổng thông tin chính thức CANTHO GREEN EXPO 2027: Nông nghiệp xanh, Đổi mới sáng tạo, Sản phẩm doanh nghiệp và Du lịch Cần Thơ.</description>",
    "    <language>vi-VN</language>",
    `    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>`,
    ...items,
    "  </channel>",
    "</rss>",
  ].join("\n");

  return new NextResponse(rss, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
