import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Box, CheckCircle2, Clock } from "lucide-react";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const products = await prisma.product.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: { translations: true },
  });

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1e2a1f]">
            Quản lý Sản phẩm 3D / AR ({products.length})
          </h1>
          <p className="text-xs text-[#5e6b60]">
            Hỗ trợ song ngữ VI/EN, tự động dịch Gemini 3.5 Flash-Lite, upload R2 và xuất QR Standee
          </p>
        </div>
        <Link
          href="/products/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a3a14]"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm sản phẩm 3D</span>
        </Link>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Sản phẩm</th>
              <th className="px-4 py-3">Ngôn ngữ</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {products.map((p) => {
              const vi = p.translations.find((t) => t.locale === "vi");
              const en = p.translations.find((t) => t.locale === "en");
              return (
                <tr key={p.id} className="hover:bg-[#faf4ee]/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Box className="h-4 w-4 shrink-0 text-[#105000]" />
                      <div>
                        <p className="font-bold text-[#1e2a1f]">
                          {vi?.name || p.slug}
                        </p>
                        <p className="font-mono text-[11px] text-[#5e6b60]">
                          /{p.slug} · {p.category}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          vi
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-400"
                        }`}
                      >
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
                    {p.status === "PUBLISHED" ? (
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
                      href={`/products/${p.id}`}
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
