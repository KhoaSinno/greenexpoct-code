import { NextRequest, NextResponse } from "next/server";
import { UpsertProductSchema } from "@greenexpo/contracts/schemas";
import { Prisma, prisma } from "@greenexpo/db";
import { requirePermission, syncPublicCache, writeAuditLog } from "@/lib/auth";
import { reconcileRichMediaAssets } from "@/lib/media-reconcile";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "products:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: { translations: true },
  });
  if (!product) {
    return NextResponse.json({ error: "Không tìm thấy sản phẩm." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, product });
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "products:write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = UpsertProductSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu cập nhật sản phẩm không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const previousTranslations = await prisma.productTranslation.findMany({
    where: { productId: id },
    select: { story: true },
  });

  const updated = await prisma.$transaction(async (tx) => {
    const product = await tx.product.update({
      where: { id },
      data: {
        slug: data.slug,
        category: data.category,
        categoryColor: data.categoryColor,
        verified: data.verified,
        traceabilityCode: data.traceabilityCode,
        posterKey: data.posterKey,
        glbMasterKey: data.glbMasterKey,
        glbMobileKey: data.glbMobileKey ?? null,
        usdzKey: data.usdzKey ?? null,
        glbMeta: data.glbMeta as Prisma.InputJsonValue,
        status: data.status,
        sortOrder: data.sortOrder,
      },
    });

    for (const t of data.translations) {
      await tx.productTranslation.upsert({
        where: { productId_locale: { productId: id, locale: t.locale } },
        update: {
          name: t.name,
          categoryLabel: t.categoryLabel,
          origin: t.origin,
          verifiedLabel: t.verifiedLabel,
          summary: t.summary,
          story: t.story,
          producer: t.producer,
          moq: t.moq,
          certification: t.certification,
          traceabilitySteps: t.traceabilitySteps as unknown as Prisma.InputJsonValue,
          ttsScript: t.ttsScript,
          ttsAudioKey: t.ttsAudioKey ?? undefined,
        },
        create: {
          productId: id,
          locale: t.locale,
          name: t.name,
          categoryLabel: t.categoryLabel,
          origin: t.origin,
          verifiedLabel: t.verifiedLabel,
          summary: t.summary,
          story: t.story,
          producer: t.producer,
          moq: t.moq,
          certification: t.certification,
          traceabilitySteps: t.traceabilitySteps as unknown as Prisma.InputJsonValue,
          ttsScript: t.ttsScript,
          ttsAudioKey: t.ttsAudioKey ?? null,
        },
      });
    }

    return tx.product.findUnique({
      where: { id: product.id },
      include: { translations: true },
    });
  });

  await reconcileRichMediaAssets({
    previousHtmls: previousTranslations.map((t) => t.story),
    nextHtmls: (updated?.translations ?? []).map((t) => t.story),
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "UPDATE_PRODUCT",
    entityType: "Product",
    entityId: id,
    detail: { slug: data.slug, status: data.status },
  });
  await syncPublicCache(["/", `/san-pham/${data.slug}`]);

  return NextResponse.json({ ok: true, product: updated });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "products:publish");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as { status?: string } | null;
  if (body?.status !== "PUBLISHED" && body?.status !== "DRAFT") {
    return NextResponse.json({ error: "Trạng thái không hợp lệ." }, { status: 400 });
  }

  const updated = await prisma.product.update({
    where: { id },
    data: { status: body.status },
    select: { id: true, slug: true, status: true },
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "TOGGLE_PRODUCT_STATUS",
    entityType: "Product",
    entityId: id,
    detail: { slug: updated.slug, status: updated.status },
  });
  await syncPublicCache(["/", `/san-pham/${updated.slug}`]);

  return NextResponse.json({ ok: true, product: updated });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "products:delete");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const previousTranslations = await prisma.productTranslation.findMany({
    where: { productId: id },
    select: { story: true },
  });
  const deleted = await prisma.product.delete({ where: { id } });

  await reconcileRichMediaAssets({
    previousHtmls: previousTranslations.map((t) => t.story),
    nextHtmls: [],
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "DELETE_PRODUCT",
    entityType: "Product",
    entityId: id,
    detail: { slug: deleted.slug },
  });
  await syncPublicCache(["/", `/san-pham/${deleted.slug}`]);

  return NextResponse.json({ ok: true });
}
