import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { prisma } from "@greenexpo/db";
import { resolveMediaUrl } from "@greenexpo/storage";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import {
  ProductsTableClient,
  type ProductRowItem,
} from "@/components/ProductsTableClient";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const products = await prisma.product.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: { translations: true },
  });

  const rows: ProductRowItem[] = products.map((p) => {
    const vi = p.translations.find((t) => t.locale === "vi");
    const en = p.translations.find((t) => t.locale === "en");
    return {
      id: p.id,
      slug: p.slug,
      name: vi?.name || p.slug,
      thumbnailUrl: resolveMediaUrl(p.posterKey),
      hasVi: Boolean(vi?.name?.trim()),
      hasEn: Boolean(en?.name?.trim()),
      status: p.status,
    };
  });

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[#1e2a1f]">
          Sản phẩm 3D / AR ({rows.length})
        </h1>
        <Link
          href="/products/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a3a14]"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm sản phẩm</span>
        </Link>
      </div>

      <ProductsTableClient
        initialRows={rows}
        publicSiteUrl={process.env.PUBLIC_SITE_URL || "https://canthogreenexpo.com"}
      />
    </AdminShell>
  );
}
