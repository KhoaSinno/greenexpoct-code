import { notFound, redirect } from "next/navigation";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import {
  ProductEditorForm,
  type ProductFormInitial,
  type ProductTranslationForm,
} from "@/components/ProductEditorForm";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const row = await prisma.product.findUnique({
    where: { id },
    include: { translations: true },
  });
  if (!row) notFound();

  const initial: ProductFormInitial = {
    id: row.id,
    slug: row.slug,
    category: (["craft", "agri", "heritage", "eco"].includes(row.category)
      ? row.category
      : "agri") as ProductFormInitial["category"],
    categoryColor: row.categoryColor,
    verified: row.verified,
    traceabilityCode: row.traceabilityCode,
    posterKey: row.posterKey,
    glbMasterKey: row.glbMasterKey,
    glbMobileKey: row.glbMobileKey,
    usdzKey: row.usdzKey,
    glbMeta: (row.glbMeta as Record<string, unknown>) || {},
    status: row.status,
    sortOrder: row.sortOrder,
    translations: row.translations
      .filter((t) => t.locale === "vi" || t.locale === "en")
      .map(
        (t): ProductTranslationForm => ({
          locale: t.locale as "vi" | "en",
          name: t.name,
          categoryLabel: t.categoryLabel,
          origin: t.origin,
          verifiedLabel: t.verifiedLabel,
          summary: t.summary,
          story: t.story,
          producer: t.producer,
          moq: t.moq,
          certification: t.certification,
          traceabilitySteps: Array.isArray(t.traceabilitySteps)
            ? (t.traceabilitySteps as { step: string; detail: string }[])
            : [],
          ttsScript: t.ttsScript,
          ttsAudioKey: t.ttsAudioKey,
        })
      ),
  };

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <ProductEditorForm
        initial={initial}
        cdnBaseUrl={process.env.MEDIA_CDN_BASE_URL || ""}
      />
    </AdminShell>
  );
}
