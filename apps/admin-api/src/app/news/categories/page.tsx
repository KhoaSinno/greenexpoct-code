import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { ensureDefaultNewsCategories } from "@/lib/news-categories-bootstrap";
import { AdminShell } from "@/components/AdminShell";
import {
  NewsCategoriesClient,
  type CategoryRow,
} from "@/components/NewsCategoriesClient";

export const dynamic = "force-dynamic";

export default async function AdminNewsCategoriesPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/news");

  await ensureDefaultNewsCategories();

  const categories = await prisma.newsCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      translations: true,
      _count: { select: { articles: true } },
    },
  });

  const rows: CategoryRow[] = categories.map((c) => {
    const vi = c.translations.find((t) => t.locale === "vi");
    const en = c.translations.find((t) => t.locale === "en");
    return {
      id: c.id,
      slug: c.slug,
      accentColor: c.accentColor,
      sortOrder: c.sortOrder,
      isActive: c.isActive,
      viName: vi?.name || c.slug,
      viDesc: vi?.description || "",
      enName: en?.name || "",
      enDesc: en?.description || "",
      articleCount: c._count.articles,
    };
  });

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/news"
              className="rounded-xl border border-[#dccdba] bg-white p-2 text-[#105000] hover:bg-[#eaf2e1]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <h1 className="text-xl font-bold text-[#1e2a1f]">
              Chuyên mục Tin tức ({rows.length})
            </h1>
          </div>
        </div>

        <NewsCategoriesClient initialCategories={rows} />
      </div>
    </AdminShell>
  );
}
