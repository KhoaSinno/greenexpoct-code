import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma, isDatabaseConfigured } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import {
  Box,
  Compass,
  Cpu,
  Shield,
  Users,
  FileClock,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const isSuperAdmin = session.role === "SUPER_ADMIN";

  let stats = { products: 0, tours: 0, jobs: 0, admins: 0 };
  if (isDatabaseConfigured()) {
    const [products, tours, jobs, admins] = await Promise.all([
      prisma.product.count(),
      prisma.tourScene.count(),
      prisma.mediaJob.count({ where: { status: { in: ["QUEUED", "PROCESSING"] } } }),
      isSuperAdmin ? prisma.adminUser.count() : Promise.resolve(0),
    ]);
    stats = { products, tours, jobs, admins };
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#eadfd1] bg-white p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#105000] px-2.5 py-0.5 text-[11px] font-bold text-[#ffcf82]">
              {session.role}
            </span>
            <span className="text-xs text-[#5e6b60]">{session.email}</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-[#1e2a1f]">
            Quản trị Triển lãm Số · CANTHO GREEN EXPO 2027
          </h1>
        </div>
        <form action="/api/admin/auth/logout" method="POST">
          <button
            type="submit"
            className="rounded-xl border border-[#dccdba] px-4 py-2 text-xs font-bold text-[#1e2a1f] hover:bg-[#f5eee4]"
          >
            Đăng xuất
          </button>
        </form>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#eadfd1] bg-white p-5">
          <Box className="mb-2 h-5 w-5 text-[#105000]" />
          <p className="text-2xl font-extrabold">{stats.products}</p>
          <p className="text-xs font-medium text-[#5e6b60]">Sản phẩm 3D / AR (VI &amp; EN)</p>
        </div>

        <div className="rounded-2xl border border-[#eadfd1] bg-white p-5">
          <Compass className="mb-2 h-5 w-5 text-[#105000]" />
          <p className="text-2xl font-extrabold">{stats.tours}</p>
          <p className="text-xs font-medium text-[#5e6b60]">Khu vực Tour 360° (VI &amp; EN)</p>
        </div>

        <div className="rounded-2xl border border-[#eadfd1] bg-white p-5">
          <Cpu className="mb-2 h-5 w-5 text-[#105000]" />
          <p className="text-2xl font-extrabold">{stats.jobs}</p>
          <p className="text-xs font-medium text-[#5e6b60]">Tiến trình 3D / 360° đang xử lý</p>
        </div>

        {isSuperAdmin && (
          <Link
            href="/users"
            className="rounded-2xl border border-[#105000]/30 bg-[#eaf2e1] p-5 transition hover:border-[#105000]"
          >
            <Users className="mb-2 h-5 w-5 text-[#105000]" />
            <p className="text-2xl font-extrabold text-[#105000]">{stats.admins}</p>
            <p className="text-xs font-bold text-[#105000]">
              Quản lý tài khoản Admin (SUPER_ADMIN) →
            </p>
          </Link>
        )}
      </section>

      <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#eadfd1] bg-white p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold">
            <Shield className="h-4 w-4 text-[#105000]" />
            <span>API Endpoints (Control Plane)</span>
          </div>
          <ul className="space-y-1.5 font-mono text-xs text-[#5e6b60]">
            <li>GET/POST /api/admin/products</li>
            <li>GET/POST /api/admin/tours</li>
            <li>POST /api/admin/upload/presign (R2 Direct PUT)</li>
            <li>GET/POST /api/admin/jobs (BullMQ 3D KTX2 / 360° Unzip / TTS)</li>
            {isSuperAdmin && (
              <>
                <li className="font-bold text-[#105000]">GET/POST /api/admin/users (SUPER_ADMIN)</li>
                <li className="font-bold text-[#105000]">GET /api/admin/audit (SUPER_ADMIN)</li>
              </>
            )}
          </ul>
        </div>

        {isSuperAdmin && (
          <div className="rounded-2xl border border-[#eadfd1] bg-white p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold">
              <FileClock className="h-4 w-4 text-[#105000]" />
              <span>Quyền hạn RBAC hiện hành</span>
            </div>
            <p className="text-xs leading-relaxed text-[#5e6b60]">
              Bạn đang đăng nhập bằng <strong>SUPER_ADMIN</strong>. Bạn có thể tạo tài khoản{" "}
              <strong>ADMIN</strong> để bàn giao cho Ban Tổ Chức / Khách hàng tại mục{" "}
              <Link href="/users" className="font-bold text-[#105000] underline">
                Quản lý tài khoản
              </Link>
              , khóa phiên đăng nhập tức thì qua Redis và tra cứu toàn bộ nhật ký thao tác.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
