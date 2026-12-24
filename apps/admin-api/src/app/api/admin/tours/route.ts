import { NextRequest, NextResponse } from "next/server";
import { UpsertTourSceneSchema } from "@greenexpo/contracts/schemas";
import { Prisma, prisma } from "@greenexpo/db";
import { requirePermission, syncPublicCache, writeAuditLog } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "tours:read");
  if (!auth.ok) return auth.response;

  const tours = await prisma.tourScene.findMany({
    orderBy: [{ sortOrder: "asc" }, { number: "asc" }],
    include: {
      translations: true,
      productLinks: { orderBy: { sortOrder: "asc" } },
    },
  });
  return NextResponse.json({ ok: true, tours });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "tours:write");
  if (!auth.ok) return auth.response;

  const parsed = UpsertTourSceneSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu Tour 360° không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const created = await prisma.tourScene.create({
    data: {
      slug: data.slug,
      number: data.number,
      zoneColor: data.zoneColor,
      thumbnailKey: data.thumbnailKey,
      tourSourceType: data.tourSourceType,
      tourEntryKey: data.tourEntryKey,
      tourStoragePrefix: data.tourStoragePrefix ?? null,
      status: data.status,
      sortOrder: data.sortOrder,
      translations: {
        create: data.translations.map((t) => ({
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
        })),
      },
      productLinks: {
        create: data.relatedProductIds.map((productId, idx) => ({
          productId,
          sortOrder: idx,
        })),
      },
    },
    include: { translations: true, productLinks: true },
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "CREATE_TOUR",
    entityType: "TourScene",
    entityId: created.id,
    detail: { slug: created.slug, status: created.status },
  });
  await syncPublicCache(["/", `/trai-nghiem-360/${created.slug}`]);

  return NextResponse.json({ ok: true, tour: created }, { status: 201 });
}
