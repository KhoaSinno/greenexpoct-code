import { notFound, redirect } from "next/navigation";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import {
  TourEditorForm,
  type TourFormInitial,
  type TourTranslationForm,
} from "@/components/TourEditorForm";

export const dynamic = "force-dynamic";

export default async function EditTourPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const [row, products] = await Promise.all([
    prisma.tourScene.findUnique({
      where: { id },
      include: {
        translations: true,
        productLinks: { orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.product.findMany({
      orderBy: { sortOrder: "asc" },
      include: { translations: { where: { locale: "vi" } } },
    }),
  ]);
  if (!row) notFound();

  const initial: TourFormInitial = {
    id: row.id,
    slug: row.slug,
    number: row.number,
    zoneColor: row.zoneColor,
    thumbnailKey: row.thumbnailKey,
    tourSourceType: row.tourSourceType,
    tourEntryKey: row.tourEntryKey,
    tourStoragePrefix: row.tourStoragePrefix,
    status: row.status,
    sortOrder: row.sortOrder,
    relatedProductIds: row.productLinks.map((l) => l.productId),
    translations: row.translations
      .filter((t) => t.locale === "vi" || t.locale === "en")
      .map(
        (t): TourTranslationForm => ({
          locale: t.locale as "vi" | "en",
          title: t.title,
          tagline: t.tagline,
          location: t.location,
          zone: t.zone,
          description: t.description,
          intro: t.intro,
          storyLead: t.storyLead,
          storyBlocks: Array.isArray(t.storyBlocks)
            ? (t.storyBlocks as { heading: string; body: string }[])
            : [],
          steps: Array.isArray(t.steps)
            ? (t.steps as { label: string; title: string; detail: string }[])
            : [],
          metrics: Array.isArray(t.metrics)
            ? (t.metrics as { value: string; label: string }[])
            : [],
          ttsScript: t.ttsScript,
          ttsAudioKey: t.ttsAudioKey,
        })
      ),
  };

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <TourEditorForm
        initial={initial}
        allProducts={products.map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.translations[0]?.name || p.slug,
        }))}
        cdnBaseUrl={process.env.MEDIA_CDN_BASE_URL || ""}
      />
    </AdminShell>
  );
}
