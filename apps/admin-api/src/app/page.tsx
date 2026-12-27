import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma, isDatabaseConfigured } from "@greenexpo/db";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/AdminShell";
import {
  Box,
  Compass,
  Cpu,
  Users,
  Plus,
  ArrowUpRight,
  HardDrive,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) redirect("/login");

  const isSuperAdmin = session.role === "SUPER_ADMIN";

  let stats = { products: 0, tours: 0, jobs: 0, admins: 0, orphans: 0 };
  let recentJobs: {
    id: string;
    type: string;
    status: string;
    progress: number;
    createdAt: Date;
  }[] = [];

  if (isDatabaseConfigured()) {
    const [products, tours, jobs, admins, orphans, latestJobs] =
      await Promise.all([
        prisma.product.count(),
        prisma.tourScene.count(),
        prisma.mediaJob.count({
          where: { status: { in: ["QUEUED", "PROCESSING"] } },
        }),
        isSuperAdmin ? prisma.adminUser.count() : Promise.resolve(0),
        isSuperAdmin
          ? prisma.mediaAsset.count({ where: { status: "ORPHAN" } })
          : Promise.resolve(0),
        prisma.mediaJob.findMany({
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            type: true,
            status: true,
            progress: true,
            createdAt: true,
          },
        }),
      ]);
    stats = { products, tours, jobs, admins, orphans };
    recentJobs = latestJobs;
  }

  return (
    <AdminShell user={{ email: session.email, role: session.role }}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1e2a1f]">
            Bảng điều khiển · CANTHO GREEN EXPO 2027
          </h1>
          <p className="text-xs text-[#5e6b60]">
            Quản lý tập trung nội dung song ngữ VI/EN, mô hình 3D siêu nét trên R2 và Tour 360°
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/products/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#105000] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0a3a14]"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm sản phẩm 3D</span>
          </Link>
          <Link
            href="/tours/new"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdba] bg-white px-3.5 py-2 text-xs font-bold text-[#105000] hover:bg-[#eaf2e1]"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm khu 360°</span>
          </Link>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/products"
          className="rounded-2xl border border-[#eadfd1] bg-white p-5 transition hover:border-[#105000]"
        >
          <div className="mb-2 flex items-center justify-between">
            <Box className="h-5 w-5 text-[#105000]" />
            <ArrowUpRight className="h-4 w-4 text-[#5e6b60]" />
          </div>
          <p className="text-2xl font-extrabold">{stats.products}</p>
          <p className="text-xs font-medium text-[#5e6b60]">
            Sản phẩm 3D / AR (VI &amp; EN)
          </p>
        </Link>

        <Link
          href="/tours"
          className="rounded-2xl border border-[#eadfd1] bg-white p-5 transition hover:border-[#105000]"
        >
          <div className="mb-2 flex items-center justify-between">
            <Compass className="h-5 w-5 text-[#105000]" />
            <ArrowUpRight className="h-4 w-4 text-[#5e6b60]" />
          </div>
          <p className="text-2xl font-extrabold">{stats.tours}</p>
          <p className="text-xs font-medium text-[#5e6b60]">
            Khu vực Tour 360° (VI &amp; EN)
          </p>
        </Link>

        <Link
          href="/jobs"
          className="rounded-2xl border border-[#eadfd1] bg-white p-5 transition hover:border-[#105000]"
        >
          <div className="mb-2 flex items-center justify-between">
            <Cpu className="h-5 w-5 text-[#105000]" />
            <ArrowUpRight className="h-4 w-4 text-[#5e6b60]" />
          </div>
          <p className="text-2xl font-extrabold">{stats.jobs}</p>
          <p className="text-xs font-medium text-[#5e6b60]">
            Tiến trình Media đang chạy
          </p>
        </Link>

        {isSuperAdmin ? (
          <Link
            href="/users"
            className="rounded-2xl border border-[#105000]/30 bg-[#eaf2e1] p-5 transition hover:border-[#105000]"
          >
            <div className="mb-2 flex items-center justify-between">
              <Users className="h-5 w-5 text-[#105000]" />
              <ArrowUpRight className="h-4 w-4 text-[#105000]" />
            </div>
            <p className="text-2xl font-extrabold text-[#105000]">
              {stats.admins}
            </p>
            <p className="text-xs font-bold text-[#105000]">
              Tài khoản Admin · {stats.orphans} file rác R2
            </p>
          </Link>
        ) : (
          <a
            href="https://canthogreenexpo.com"
            target="_blank"
            rel="noreferrer"
            className="rounded-2xl border border-[#eadfd1] bg-white p-5 transition hover:border-[#105000]"
          >
            <div className="mb-2 flex items-center justify-between">
              <HardDrive className="h-5 w-5 text-[#105000]" />
              <ArrowUpRight className="h-4 w-4 text-[#5e6b60]" />
            </div>
            <p className="text-base font-extrabold text-[#105000]">
              Xem Trang Công Khai
            </p>
            <p className="text-xs text-[#5e6b60]">canthogreenexpo.com</p>
          </a>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-[#eadfd1] bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#1e2a1f]">
            Tiến trình xử lý Media gần nhất
          </h2>
          <Link
            href="/jobs"
            className="text-xs font-bold text-[#105000] hover:underline"
          >
            Xem tất cả →
          </Link>
        </div>
        {recentJobs.length === 0 ? (
          <p className="text-xs text-[#5e6b60]">
            Chưa có tiến trình xử lý 3D, 360° hoặc TTS nào được kích hoạt.
          </p>
        ) : (
          <ul className="divide-y divide-[#eadfd1] text-xs">
            {recentJobs.map((j) => (
              <li
                key={j.id}
                className="flex items-center justify-between py-2.5"
              >
                <div>
                  <span className="font-bold text-[#1e2a1f]">{j.type}</span>
                  <span className="ml-2 font-mono text-[11px] text-[#5e6b60]">
                    {j.id}
                  </span>
                </div>
                <span className="rounded-full bg-[#f5eee4] px-2.5 py-0.5 font-bold text-[#105000]">
                  {j.status} ({j.progress}%)
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}
