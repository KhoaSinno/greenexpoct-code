import { redirect } from "next/navigation";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { ensureDefaultNewsCategories } from "@/lib/news-categories-bootstrap";
import { AdminShell } from "@/components/AdminShell";
import { NewsEditorForm } from "@/components/NewsEditorForm";

export const dynamic = "force-dynamic";

export default async function AdminNewNewsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  await ensureDefaultNewsCategories();

  const [categories, products, tours] = await Promise.all([
    prisma.newsCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }],
      include: { translations: { where: { locale: "vi" } } },
    }),
    prisma.product.findMany({
      orderBy: [{ sortOrder: "asc" }],
      include: { translations: { where: { locale: "vi" } } },
    }),
    prisma.tourScene.findMany({
      orderBy: [{ sortOrder: "asc" }],
      include: { translations: { where: { locale: "vi" } } },
    }),
  ]);

  const cdnBaseUrl = (
    process.env.MEDIA_CDN_BASE_URL ||
    process.env.R2_PUBLIC_URL ||
    ""
  ).trim();

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <NewsEditorForm
        cdnBaseUrl={cdnBaseUrl}
        categories={categories.map((c) => ({
          id: c.id,
          name: c.translations[0]?.name || c.slug,
        }))}
        allProducts={products.map((p) => ({
          id: p.id,
          name: p.translations[0]?.name || p.slug,
        }))}
        allTours={tours.map((t) => ({
          id: t.id,
          title: t.translations[0]?.title || t.slug,
        }))}
      />
    </AdminShell>
  );
}
