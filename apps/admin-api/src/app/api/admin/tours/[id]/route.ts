import { NextRequest, NextResponse } from "next/server";
import { UpsertTourSceneSchema } from "@greenexpo/contracts/schemas";
import { Prisma, prisma } from "@greenexpo/db";
import { requirePermission, syncPublicCache, writeAuditLog } from "@/lib/auth";
import { reconcileRichMediaAssets } from "@/lib/media-reconcile";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "tours:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const tour = await prisma.tourScene.findUnique({
    where: { id },
    include: {
      translations: true,
      productLinks: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!tour) {
    return NextResponse.json(
      { error: "Không tìm thấy không gian Tour 360°." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true, tour });
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "tours:write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = UpsertTourSceneSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu cập nhật Tour 360° không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const previousTranslations = await prisma.tourSceneTranslation.findMany({
    where: { tourSceneId: id },
    select: { intro: true },
  });

  const updated = await prisma.$transaction(async (tx) => {
    await tx.tourScene.update({
      where: { id },
      data: {
        slug: data.slug,
        number: data.number,
        zoneColor: data.zoneColor,
        thumbnailKey: data.thumbnailKey,
        tourSourceType: data.tourSourceType,
        tourEntryKey: data.tourEntryKey,
        tourStoragePrefix: data.tourStoragePrefix ?? undefined,
        status: data.status,
        sortOrder: data.sortOrder,
      },
    });

    for (const t of data.translations) {
      await tx.tourSceneTranslation.upsert({
        where: { tourSceneId_locale: { tourSceneId: id, locale: t.locale } },
        update: {
          title: t.title,
          tagline: t.tagline,
          location: t.location,
          zone: t.zone,
          description: t.description,
          intro: t.intro,
          storyLead: t.storyLead,
          storyBlocks: t.storyBlocks as unknown as Prisma.InputJsonValue,
          steps: t.steps as unknown as Prisma.InputJsonValue,
          metrics: t.metrics as unknown as Prisma.InputJsonValue,
          ttsScript: t.ttsScript,
          ttsAudioKey: t.ttsAudioKey ?? undefined,
        },
        create: {
          tourSceneId: id,
          locale: t.locale,
          title: t.title,
          tagline: t.tagline,
          location: t.location,
          zone: t.zone,
          description: t.description,
          intro: t.intro,
          storyLead: t.storyLead,
          storyBlocks: t.storyBlocks as unknown as Prisma.InputJsonValue,
          steps: t.steps as unknown as Prisma.InputJsonValue,
          metrics: t.metrics as unknown as Prisma.InputJsonValue,
          ttsScript: t.ttsScript,
          ttsAudioKey: t.ttsAudioKey ?? null,
        },
      });
    }

    await tx.tourSceneProduct.deleteMany({ where: { tourSceneId: id } });
    for (let i = 0; i < data.relatedProductIds.length; i++) {
      await tx.tourSceneProduct.create({
        data: {
          tourSceneId: id,
          productId: data.relatedProductIds[i],
          sortOrder: i,
        },
      });
    }

    return tx.tourScene.findUnique({
      where: { id },
      include: { translations: true, productLinks: true },
    });
  });

  await reconcileRichMediaAssets({
    previousHtmls: previousTranslations.map((t) => t.intro),
    nextHtmls: (updated?.translations ?? []).map((t) => t.intro),
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "UPDATE_TOUR",
    entityType: "TourScene",
    entityId: id,
    detail: { slug: data.slug, status: data.status },
  });
  await syncPublicCache(["/", `/trai-nghiem-360/${data.slug}`]);

  return NextResponse.json({ ok: true, tour: updated });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "tours:publish");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as { status?: string } | null;
  if (body?.status !== "PUBLISHED" && body?.status !== "DRAFT") {
    return NextResponse.json({ error: "Trạng thái không hợp lệ." }, { status: 400 });
  }

  const updated = await prisma.tourScene.update({
    where: { id },
    data: { status: body.status },
    select: { id: true, slug: true, status: true },
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "TOGGLE_TOUR_STATUS",
    entityType: "TourScene",
    entityId: id,
    detail: { slug: updated.slug, status: updated.status },
  });
  await syncPublicCache(["/", `/trai-nghiem-360/${updated.slug}`]);

  return NextResponse.json({ ok: true, tour: updated });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "tours:delete");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const previousTranslations = await prisma.tourSceneTranslation.findMany({
    where: { tourSceneId: id },
    select: { intro: true },
  });
  const deleted = await prisma.tourScene.delete({ where: { id } });

  await reconcileRichMediaAssets({
    previousHtmls: previousTranslations.map((t) => t.intro),
    nextHtmls: [],
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "DELETE_TOUR",
    entityType: "TourScene",
    entityId: id,
    detail: { slug: deleted.slug },
  });
  await syncPublicCache(["/", `/trai-nghiem-360/${deleted.slug}`]);

  return NextResponse.json({ ok: true });
}
