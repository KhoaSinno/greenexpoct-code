import { NextRequest, NextResponse } from "next/server";
import { UpsertNewsCategorySchema } from "@greenexpo/contracts/schemas";
import { prisma } from "@greenexpo/db";
import { requirePermission, syncPublicCache, writeAuditLog } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "news:categories");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = UpsertNewsCategorySchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu chuyên mục không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const updated = await prisma.$transaction(async (tx) => {
    await tx.newsCategory.update({
      where: { id },
      data: {
        slug: data.slug,
        accentColor: data.accentColor,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      },
    });

    for (const t of data.translations) {
      await tx.newsCategoryTranslation.upsert({
        where: { categoryId_locale: { categoryId: id, locale: t.locale } },
        update: { name: t.name, description: t.description },
        create: {
          categoryId: id,
          locale: t.locale,
          name: t.name,
          description: t.description,
        },
      });
    }

    return tx.newsCategory.findUnique({
      where: { id },
      include: { translations: true, _count: { select: { articles: true } } },
    });
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "UPDATE_NEWS_CATEGORY",
    entityType: "NewsCategory",
    entityId: id,
    detail: { slug: data.slug },
  });
  await syncPublicCache(["/", "/tin-tuc", `/tin-tuc/chuyen-muc/${data.slug}`]);

  return NextResponse.json({ ok: true, category: updated });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "news:categories");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const articleCount = await prisma.newsArticle.count({
    where: { categoryId: id },
  });
  if (articleCount > 0) {
    return NextResponse.json(
      {
        error: `Không thể xóa chuyên mục đang có ${articleCount} bài viết. Vui lòng chuyển bài viết sang chuyên mục khác trước.`,
      },
      { status: 409 }
    );
  }

  const deleted = await prisma.newsCategory.delete({ where: { id } });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "DELETE_NEWS_CATEGORY",
    entityType: "NewsCategory",
    entityId: id,
    detail: { slug: deleted.slug },
  });
  await syncPublicCache(["/", "/tin-tuc"]);

  return NextResponse.json({ ok: true });
}
