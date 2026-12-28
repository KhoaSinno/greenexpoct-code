import { NextRequest, NextResponse } from "next/server";
import { UpsertNewsArticleSchema } from "@greenexpo/contracts/schemas";
import { Prisma, prisma } from "@greenexpo/db";
import { requirePermission, syncPublicCache, writeAuditLog } from "@/lib/auth";
import { reconcileRichMediaAssets } from "@/lib/media-reconcile";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "news:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const article = await prisma.newsArticle.findUnique({
    where: { id },
    include: {
      category: { include: { translations: true } },
      translations: true,
      productLinks: { orderBy: { sortOrder: "asc" } },
      tourLinks: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!article) {
    return NextResponse.json(
      { error: "Không tìm thấy bài viết." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true, article });
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "news:write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = UpsertNewsArticleSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu cập nhật bài viết không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const existing = await prisma.newsArticle.findUnique({
    where: { id },
    include: {
      translations: { select: { content: true } },
      category: { select: { slug: true } },
    },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Không tìm thấy bài viết." },
      { status: 404 }
    );
  }

  const publishedAt =
    data.publishedAt !== undefined
      ? data.publishedAt
        ? new Date(data.publishedAt)
        : null
      : existing.publishedAt ?? (data.status === "PUBLISHED" ? new Date() : null);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.newsArticle.update({
      where: { id },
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
      },
    });

    for (const t of data.translations) {
      await tx.newsArticleTranslation.upsert({
        where: { articleId_locale: { articleId: id, locale: t.locale } },
        update: {
          title: t.title,
          excerpt: t.excerpt,
          content: t.content,
          seoTitle: t.seoTitle,
          seoDescription: t.seoDescription,
          tags: t.tags as unknown as Prisma.InputJsonValue,
        },
        create: {
          articleId: id,
          locale: t.locale,
          title: t.title,
          excerpt: t.excerpt,
          content: t.content,
          seoTitle: t.seoTitle,
          seoDescription: t.seoDescription,
          tags: t.tags as unknown as Prisma.InputJsonValue,
        },
      });
    }

    await tx.newsArticleProduct.deleteMany({ where: { articleId: id } });
    for (let i = 0; i < data.relatedProductIds.length; i++) {
      await tx.newsArticleProduct.create({
        data: {
          articleId: id,
          productId: data.relatedProductIds[i],
          sortOrder: i,
        },
      });
    }

    await tx.newsArticleTour.deleteMany({ where: { articleId: id } });
    for (let i = 0; i < data.relatedTourIds.length; i++) {
      await tx.newsArticleTour.create({
        data: {
          articleId: id,
          tourSceneId: data.relatedTourIds[i],
          sortOrder: i,
        },
      });
    }

    return tx.newsArticle.findUnique({
      where: { id },
      include: {
        category: { select: { slug: true } },
        translations: true,
        productLinks: true,
        tourLinks: true,
      },
    });
  });

  await reconcileRichMediaAssets({
    previousHtmls: existing.translations.map((t) => t.content),
    nextHtmls: (updated?.translations ?? []).map((t) => t.content),
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "UPDATE_NEWS_ARTICLE",
    entityType: "NewsArticle",
    entityId: id,
    detail: { slug: data.slug, status: data.status },
  });
  await syncPublicCache([
    "/",
    "/tin-tuc",
    `/tin-tuc/${existing.slug}`,
    `/tin-tuc/${data.slug}`,
    `/tin-tuc/chuyen-muc/${existing.category.slug}`,
    ...(updated?.category.slug
      ? [`/tin-tuc/chuyen-muc/${updated.category.slug}`]
      : []),
  ]);

  return NextResponse.json({ ok: true, article: updated });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "news:publish");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as {
    status?: string;
    isFeatured?: boolean;
  } | null;

  const existing = await prisma.newsArticle.findUnique({
    where: { id },
    include: { category: { select: { slug: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Không tìm thấy bài viết." }, { status: 404 });
  }

  const patchData: Prisma.NewsArticleUpdateInput = {};
  if (body?.status === "PUBLISHED" || body?.status === "DRAFT") {
    patchData.status = body.status;
    if (body.status === "PUBLISHED" && !existing.publishedAt) {
      patchData.publishedAt = new Date();
    }
  }
  if (typeof body?.isFeatured === "boolean") {
    patchData.isFeatured = body.isFeatured;
  }

  const updated = await prisma.newsArticle.update({
    where: { id },
    data: patchData,
    select: { id: true, slug: true, status: true, isFeatured: true, publishedAt: true },
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "TOGGLE_NEWS_STATUS",
    entityType: "NewsArticle",
    entityId: id,
    detail: { slug: updated.slug, status: updated.status, isFeatured: updated.isFeatured },
  });
  await syncPublicCache([
    "/",
    "/tin-tuc",
    `/tin-tuc/${updated.slug}`,
    `/tin-tuc/chuyen-muc/${existing.category.slug}`,
  ]);

  return NextResponse.json({ ok: true, article: updated });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "news:delete");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.newsArticle.findUnique({
    where: { id },
    include: {
      translations: { select: { content: true } },
      category: { select: { slug: true } },
    },
  });
  if (!existing) {
    return NextResponse.json({ error: "Không tìm thấy bài viết." }, { status: 404 });
  }

  await prisma.newsArticle.delete({ where: { id } });

  await reconcileRichMediaAssets({
    previousHtmls: existing.translations.map((t) => t.content),
    nextHtmls: [],
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "DELETE_NEWS_ARTICLE",
    entityType: "NewsArticle",
    entityId: id,
    detail: { slug: existing.slug },
  });
  await syncPublicCache([
    "/",
    "/tin-tuc",
    `/tin-tuc/${existing.slug}`,
    `/tin-tuc/chuyen-muc/${existing.category.slug}`,
  ]);

  return NextResponse.json({ ok: true });
}
