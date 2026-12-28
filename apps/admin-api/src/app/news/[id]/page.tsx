import { notFound, redirect } from "next/navigation";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import {
  NewsEditorForm,
  type NewsFormInitial,
  type NewsTranslationForm,
} from "@/components/NewsEditorForm";

export const dynamic = "force-dynamic";

export default async function AdminEditNewsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const { id } = await params;

  const [article, categories, products, tours] = await Promise.all([
    prisma.newsArticle.findUnique({
      where: { id },
      include: {
        translations: true,
        productLinks: { orderBy: { sortOrder: "asc" } },
        tourLinks: { orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.newsCategory.findMany({
      orderBy: [{ sortOrder: "asc" }],
      include: { translations: { where: { locale: "vi" } } },
    }),
    prisma.product.findMany({
      orderBy: [{ sortOrder: "asc" }],
      include: { translations: { where: { locale: "vi" } } },
    }),
    prisma.tourScene.findMany({
      orderBy: [{ sortOrder: "asc" }],
      include: { translations: { where: { locale: "vi" } } },
    }),
  ]);

  if (!article) notFound();

  const initial: NewsFormInitial = {
    id: article.id,
    slug: article.slug,
    categoryId: article.categoryId,
    coverKey: article.coverKey,
    authorName: article.authorName,
    sourceName: article.sourceName,
    status: article.status,
    isFeatured: article.isFeatured,
    isPinned: article.isPinned,
    isSponsored: article.isSponsored,
    publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
    relatedProductIds: article.productLinks.map((l) => l.productId),
    relatedTourIds: article.tourLinks.map((l) => l.tourSceneId),
    translations: article.translations
      .filter((t) => t.locale === "vi" || t.locale === "en")
      .map(
        (t): NewsTranslationForm => ({
          locale: t.locale as "vi" | "en",
          title: t.title,
          excerpt: t.excerpt,
          content: t.content,
          seoTitle: t.seoTitle,
          seoDescription: t.seoDescription,
          tags: Array.isArray(t.tags) ? (t.tags as string[]) : [],
        })
      ),
  };

  const cdnBaseUrl = (
    process.env.MEDIA_CDN_BASE_URL ||
    process.env.R2_PUBLIC_URL ||
    ""
  ).trim();

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <NewsEditorForm
        initial={initial}
        cdnBaseUrl={cdnBaseUrl}
        categories={categories.map((c) => ({
          id: c.id,
          name: c.translations[0]?.name || c.slug,
        }))}
        allProducts={products.map((p) => ({
          id: p.id,
          name: p.translations[0]?.name || p.slug,
        }))}
        allTours={tours.map((t) => ({
          id: t.id,
          title: t.translations[0]?.title || t.slug,
        }))}
      />
    </AdminShell>
  );
}
