import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { prisma } from "@greenexpo/db";
import { resolveMediaUrl } from "@greenexpo/storage";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import {
  ToursTableClient,
  type TourRowItem,
} from "@/components/ToursTableClient";

export const dynamic = "force-dynamic";

export default async function AdminToursPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const tours = await prisma.tourScene.findMany({
    orderBy: [{ sortOrder: "asc" }, { number: "asc" }],
    include: {
      translations: true,
      _count: { select: { productLinks: true } },
    },
  });

  const rows: TourRowItem[] = tours.map((t) => {
    const vi = t.translations.find((tr) => tr.locale === "vi");
    const en = t.translations.find((tr) => tr.locale === "en");
    return {
      id: t.id,
      slug: t.slug,
      title: vi?.title || t.slug,
      thumbnailUrl: resolveMediaUrl(t.thumbnailKey),
      linkedCount: t._count.productLinks,
      hasVi: Boolean(vi?.title?.trim()),
      hasEn: Boolean(en?.title?.trim()),
      status: t.status,
    };
  });

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[#1e2a1f]">
          Khu vực Tour 360° ({rows.length})
        </h1>
        <Link
          href="/tours/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a3a14]"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm khu 360°</span>
        </Link>
      </div>

      <ToursTableClient
        initialRows={rows}
        publicSiteUrl={process.env.PUBLIC_SITE_URL || "https://canthogreenexpo.com"}
      />
    </AdminShell>
  );
}
