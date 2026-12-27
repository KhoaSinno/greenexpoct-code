import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Compass, CheckCircle2, Clock } from "lucide-react";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";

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

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1e2a1f]">
            Quản lý Khu vực Tour 360° ({tours.length})
          </h1>
          <p className="text-xs text-[#5e6b60]">
            Hỗ trợ Link Panoee ngoài hoặc Upload gói .zip trực tiếp lên R2 cho Worker giải nén streaming
          </p>
        </div>
        <Link
          href="/tours/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a3a14]"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm khu 360°</span>
        </Link>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Khu vực 360°</th>
              <th className="px-4 py-3">Nguồn &amp; Liên kết</th>
              <th className="px-4 py-3">Ngôn ngữ</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {tours.map((t) => {
              const vi = t.translations.find((tr) => tr.locale === "vi");
              const en = t.translations.find((tr) => tr.locale === "en");
              return (
                <tr key={t.id} className="hover:bg-[#faf4ee]/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Compass className="h-4 w-4 shrink-0 text-[#105000]" />
                      <div>
                        <p className="font-bold text-[#1e2a1f]">
                          {vi?.title || t.slug}
                        </p>
                        <p className="font-mono text-[11px] text-[#5e6b60]">
                          #{t.number} · /{t.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#5e6b60]">
                    <span className="font-semibold text-[#1e2a1f]">
                      {t.tourSourceType}
                    </span>
                    <span className="ml-2">· {t._count.productLinks} SP 3D</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        VI
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          en
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        EN {en ? "✓" : "Thiếu"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {t.status === "PUBLISHED" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf2e1] px-2.5 py-0.5 font-bold text-[#105000]">
                        <CheckCircle2 className="h-3 w-3" />
                        PUBLISHED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-bold text-amber-800">
                        <Clock className="h-3 w-3" />
                        DRAFT
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/tours/${t.id}`}
                      className="rounded-lg border border-[#dccdba] px-3 py-1.5 font-bold text-[#105000] hover:bg-[#eaf2e1]"
                    >
                      Chỉnh sửa
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
