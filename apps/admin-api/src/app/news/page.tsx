import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Tags } from "lucide-react";
import { prisma } from "@greenexpo/db";
import { resolveMediaUrl } from "@greenexpo/storage";
import { getAdminSession } from "@/lib/auth";
import { ensureDefaultNewsCategories } from "@/lib/news-categories-bootstrap";
import { AdminShell } from "@/components/AdminShell";
import {
  NewsTableClient,
  type NewsCategoryOption,
  type NewsTableRow,
} from "@/components/NewsTableClient";

export const dynamic = "force-dynamic";

export default async function AdminNewsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  await ensureDefaultNewsCategories();

  const [categories, articles] = await Promise.all([
    prisma.newsCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { translations: true },
    }),
    prisma.newsArticle.findMany({
      orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
      include: {
        category: { include: { translations: true } },
        translations: true,
      },
    }),
  ]);

  const publicSiteUrl = (
    process.env.SITE_URL ||
    process.env.PUBLIC_WEB_URL ||
    "https://canthogreenexpo.com"
  ).replace(/\/+$/, "");

  const categoryOptions: NewsCategoryOption[] = categories.map((c) => {
    const vi = c.translations.find((t) => t.locale === "vi");
    return {
      id: c.id,
      slug: c.slug,
      name: vi?.name || c.slug,
      accentColor: c.accentColor,
    };
  });

  const rows: NewsTableRow[] = articles.map((a) => {
    const vi = a.translations.find((t) => t.locale === "vi");
    const en = a.translations.find((t) => t.locale === "en");
    const catVi = a.category.translations.find((t) => t.locale === "vi");
    return {
      id: a.id,
      slug: a.slug,
      title: vi?.title || en?.title || a.slug,
      categoryId: a.categoryId,
      categoryName: catVi?.name || a.category.slug,
      categoryColor: a.category.accentColor,
      coverUrl: a.coverKey ? resolveMediaUrl(a.coverKey) : "",
      status: a.status,
      isFeatured: a.isFeatured,
      isPinned: a.isPinned,
      isSponsored: a.isSponsored,
      hasVi: Boolean(vi?.title?.trim()),
      hasEn: Boolean(en?.title?.trim()),
      publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
    };
  });

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-[#1e2a1f]">
            Tin tức &amp; Bài viết ({rows.length})
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {session.role === "SUPER_ADMIN" && (
              <Link
                href="/news/categories"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdba] bg-white px-3.5 py-2 text-xs font-bold text-[#105000] hover:bg-[#eaf2e1]"
              >
                <Tags className="h-3.5 w-3.5" />
                <span>Chuyên mục</span>
              </Link>
            )}
            <Link
              href="/news/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a3a14]"
            >
              <Plus className="h-4 w-4" />
              <span>Viết bài mới</span>
            </Link>
          </div>
        </div>

        <NewsTableClient
          initialRows={rows}
          categories={categoryOptions}
          publicSiteUrl={publicSiteUrl}
        />
      </div>
    </AdminShell>
  );
}
