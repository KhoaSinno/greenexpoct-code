import { NextRequest, NextResponse } from "next/server";
import { UpsertProductSchema } from "@greenexpo/contracts/schemas";
import { Prisma, prisma } from "@greenexpo/db";
import { requirePermission, syncPublicCache, writeAuditLog } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "products:read");
  if (!auth.ok) return auth.response;

  const products = await prisma.product.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: { translations: true },
  });
  return NextResponse.json({ ok: true, products });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "products:write");
  if (!auth.ok) return auth.response;

  const parsed = UpsertProductSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu sản phẩm không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const created = await prisma.product.create({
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
      translations: {
        create: data.translations.map((t) => ({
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
        })),
      },
    },
    include: { translations: true },
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "CREATE_PRODUCT",
    entityType: "Product",
    entityId: created.id,
    detail: { slug: created.slug, status: created.status },
  });
  await syncPublicCache(["/", `/san-pham/${created.slug}`]);

  return NextResponse.json({ ok: true, product: created }, { status: 201 });
}
