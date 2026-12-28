import { NextRequest, NextResponse } from "next/server";
import { UpsertNewsArticleSchema } from "@greenexpo/contracts/schemas";
import { Prisma, prisma } from "@greenexpo/db";
import { requirePermission, syncPublicCache, writeAuditLog } from "@/lib/auth";
import { reconcileRichMediaAssets } from "@/lib/media-reconcile";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "news:read");
  if (!auth.ok) return auth.response;

  const articles = await prisma.newsArticle.findMany({
    orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
    include: {
      category: { include: { translations: true } },
      translations: true,
    },
  });

  return NextResponse.json({ ok: true, articles });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "news:write");
  if (!auth.ok) return auth.response;

  const parsed = UpsertNewsArticleSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu bài viết không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const existing = await prisma.newsArticle.findUnique({
    where: { slug: data.slug },
  });
  if (existing) {
    return NextResponse.json(
      { error: `Đường dẫn "${data.slug}" đã tồn tại.` },
      { status: 409 }
    );
  }

  const publishedAt =
    data.publishedAt
      ? new Date(data.publishedAt)
      : data.status === "PUBLISHED"
        ? new Date()
        : null;

  const created = await prisma.newsArticle.create({
    data: {
      slug: data.slug,
      categoryId: data.categoryId,
      coverKey: data.coverKey,
      authorName: data.authorName,
      sourceName: data.sourceName,
      status: data.status,
      isFeatured: data.isFeatured,
      isPinned: data.isPinned,
      isSponsored: data.isSponsored,
      publishedAt,
      translations: {
        create: data.translations.map((t) => ({
          locale: t.locale,
          title: t.title,
          excerpt: t.excerpt,
          content: t.content,
          seoTitle: t.seoTitle,
          seoDescription: t.seoDescription,
          tags: t.tags as unknown as Prisma.InputJsonValue,
        })),
      },
      productLinks: {
        create: data.relatedProductIds.map((productId, idx) => ({
          productId,
          sortOrder: idx,
        })),
      },
      tourLinks: {
        create: data.relatedTourIds.map((tourSceneId, idx) => ({
          tourSceneId,
          sortOrder: idx,
        })),
      },
    },
    include: {
      category: { select: { slug: true } },
      translations: true,
    },
  });

  await reconcileRichMediaAssets({
    previousHtmls: [],
    nextHtmls: created.translations.map((t) => t.content),
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "CREATE_NEWS_ARTICLE",
    entityType: "NewsArticle",
    entityId: created.id,
    detail: { slug: created.slug, status: created.status },
  });
  await syncPublicCache([
    "/",
    "/tin-tuc",
    `/tin-tuc/${created.slug}`,
    `/tin-tuc/chuyen-muc/${created.category.slug}`,
  ]);

  return NextResponse.json({ ok: true, article: created }, { status: 201 });
}
