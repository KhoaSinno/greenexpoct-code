import { redirect } from "next/navigation";
import { prisma } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/");

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[#1e2a1f]">
          Nhật ký Bảo mật &amp; Thao tác (Audit Log)
        </h1>
        <p className="text-xs text-[#5e6b60]">
          100 sự kiện gần nhất — chỉ hiển thị cho SUPER_ADMIN
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Thời gian</th>
              <th className="px-4 py-3">Tài khoản</th>
              <th className="px-4 py-3">Hành động</th>
              <th className="px-4 py-3">Đối tượng / IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-[#5e6b60]">
                  {l.createdAt.toISOString().replace("T", " ").slice(0, 19)}
                </td>
                <td className="px-4 py-3">
                  <p className="font-bold text-[#1e2a1f]">
                    {l.actorEmail || "(anonymous)"}
                  </p>
                  {l.actorRole && (
                    <span className="text-[10px] font-bold text-[#105000]">
                      {l.actorRole}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[#eaf2e1] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#105000]">
                    {l.action}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-[#5e6b60]">
                  <p>
                    {l.entityType} {l.entityId ? `#${l.entityId.slice(0, 8)}` : ""}
                  </p>
                  <p className="text-[10px] opacity-75">IP: {l.ipAddress || "-"}</p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
