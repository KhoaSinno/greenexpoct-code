import { NextRequest, NextResponse } from "next/server";
import { UpsertNewsCategorySchema } from "@greenexpo/contracts/schemas";
import { prisma } from "@greenexpo/db";
import { requirePermission, syncPublicCache, writeAuditLog } from "@/lib/auth";
import { ensureDefaultNewsCategories } from "@/lib/news-categories-bootstrap";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "news:read");
  if (!auth.ok) return auth.response;

  await ensureDefaultNewsCategories();

  const categories = await prisma.newsCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      translations: true,
      _count: { select: { articles: true } },
    },
  });

  return NextResponse.json({ ok: true, categories });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "news:categories");
  if (!auth.ok) return auth.response;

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
  const exists = await prisma.newsCategory.findUnique({
    where: { slug: data.slug },
  });
  if (exists) {
    return NextResponse.json(
      { error: `Slug "${data.slug}" đã tồn tại.` },
      { status: 409 }
    );
  }

  const created = await prisma.newsCategory.create({
    data: {
      slug: data.slug,
      accentColor: data.accentColor,
      sortOrder: data.sortOrder,
      isActive: data.isActive,
      translations: {
        create: data.translations.map((t) => ({
          locale: t.locale,
          name: t.name,
          description: t.description,
        })),
      },
    },
    include: { translations: true, _count: { select: { articles: true } } },
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "CREATE_NEWS_CATEGORY",
    entityType: "NewsCategory",
    entityId: created.id,
    detail: { slug: created.slug },
  });
  await syncPublicCache(["/", "/tin-tuc"]);

  return NextResponse.json({ ok: true, category: created }, { status: 201 });
}
