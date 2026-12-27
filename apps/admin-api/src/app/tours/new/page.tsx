import { redirect } from "next/navigation";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import { TourEditorForm } from "@/components/TourEditorForm";

export const dynamic = "force-dynamic";

export default async function NewTourPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const products = await prisma.product.findMany({
    orderBy: { sortOrder: "asc" },
    include: { translations: { where: { locale: "vi" } } },
  });

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <TourEditorForm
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
