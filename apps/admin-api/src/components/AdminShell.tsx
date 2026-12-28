"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Box,
  Compass,
  Newspaper,
  Cpu,
  Users,
  HardDrive,
  FileClock,
  LogOut,
  KeyRound,
  Menu,
  X,
  ArrowLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import type { AdminRole } from "@greenexpo/contracts/rbac";
import { useToast } from "./ToastProvider";

interface AdminShellProps {
  user: {
    email: string;
    role: AdminRole;
  };
  children: React.ReactNode;
}

interface Crumb {
  label: string;
  href?: string;
}

function buildBreadcrumbs(pathname: string): {
  crumbs: Crumb[];
  backHref: string | null;
} {
  if (pathname === "/") {
    return { crumbs: [{ label: "Tổng quan" }], backHref: null };
  }

  const segments = pathname.split("/").filter(Boolean);
  const crumbs: Crumb[] = [{ label: "Tổng quan", href: "/" }];

  const rootMap: Record<string, string> = {
    products: "Sản phẩm 3D / AR",
    tours: "Tour 360°",
    news: "Tin tức",
    jobs: "Tiến trình",
    users: "Tài khoản Admin",
    media: "Kho Media R2",
    audit: "Nhật ký Bảo mật",
  };

  const root = segments[0];
  const rootLabel = rootMap[root] || root;

  if (segments.length === 1) {
    crumbs.push({ label: rootLabel });
    return { crumbs, backHref: "/" };
  }

  crumbs.push({ label: rootLabel, href: `/${root}` });

  const sub = segments[1];
  if (sub === "new") {
    crumbs.push({ label: "Thêm mới" });
  } else if (sub === "categories") {
    crumbs.push({ label: "Chuyên mục" });
  } else {
    crumbs.push({ label: "Chỉnh sửa" });
  }

  return { crumbs, backHref: `/${root}` };
}

export function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);

  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const { crumbs, backHref } = useMemo(
    () => buildBreadcrumbs(pathname),
    [pathname]
  );

  const contentNav = [
    { href: "/", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/products", label: "Sản phẩm 3D / AR", icon: Box },
    { href: "/tours", label: "Tour 360°", icon: Compass },
    { href: "/news", label: "Tin tức", icon: Newspaper },
  ];

  const systemNav = [
    { href: "/users", label: "Tài khoản Admin", icon: Users },
    { href: "/media", label: "Kho Media R2", icon: HardDrive },
    { href: "/audit", label: "Nhật ký Bảo mật", icon: FileClock },
    { href: "/jobs", label: "Tiến trình", icon: Cpu },
  ];

  const adminSecondaryNav = [
    { href: "/jobs", label: "Tiến trình", icon: Cpu },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    try {
      const res = await fetch("/api/admin/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Không thể đổi mật khẩu.");
      } else {
        toast.success("Đã đổi mật khẩu thành công.");
        setCurrentPassword("");
        setNewPassword("");
        setPwdOpen(false);
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSavingPwd(false);
    }
  }

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
      active
        ? "bg-gradient-to-r from-[#146500] to-[#1f7d09] text-[#ffcf82] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_-4px_rgba(0,0,0,0.4)] border border-[#ffcf82]/30"
        : "text-white/80 border border-transparent hover:bg-white/10 hover:text-white"
    }`;

  const sidebarContent = (
    <div className="admin-sidebar-gradient flex h-full flex-col justify-between text-[#e6efe1] border-r border-white/10">
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F7F4EA] p-0.5 shadow-md ring-2 ring-[#ffcf82]/35 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo_ct.webp"
              alt="CANTHO GREEN EXPO 2027"
              className="h-full w-full rounded-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-extrabold uppercase tracking-wider text-[#ffcf82]">
              GREEN EXPO 2027
            </p>
            <p className="truncate text-xs font-semibold text-white/95">
              Admin CMS Studio
            </p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col justify-between gap-6 px-3 py-4">
          <div className="space-y-6">
            <div>
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-white/45">
                Nội dung Triển lãm
              </p>
              <ul className="space-y-1">
                {contentNav.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        className={navLinkClass(active)}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            {isSuperAdmin && (
              <div>
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-[#ffcf82]/75">
                  Quản trị Hệ thống
                </p>
                <ul className="space-y-1">
                  {systemNav.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setDrawerOpen(false)}
                          className={navLinkClass(active)}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {!isSuperAdmin && (
            <div className="border-t border-white/10 pt-3">
              <ul className="space-y-1">
                {adminSecondaryNav.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                          active
                            ? "bg-white/15 text-[#ffcf82]"
                            : "text-white/55 hover:bg-white/10 hover:text-white/90"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </nav>
      </div>

      <div className="border-t border-white/10 p-3.5">
        <div className="mb-3 rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-md">
          <span
            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${
              isSuperAdmin
                ? "bg-gradient-to-r from-[#ffcf82] to-[#f4b756] text-[#2a1d03]"
                : "bg-[#105000] text-[#c6ea8f]"
            }`}
          >
            {user.role}
          </span>
          <p className="mt-1.5 truncate text-xs font-medium text-white/90">
            {user.email}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPwdOpen(true)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/10 px-2.5 py-2 text-[11px] font-semibold text-white transition hover:bg-white/15 active:scale-95 cursor-pointer"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Đổi MK</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-400/20 bg-red-500/20 px-2.5 py-2 text-[11px] font-semibold text-red-100 transition hover:bg-red-500/30 active:scale-95 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Thoát</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] text-[#1e2a1f]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-[100dvh] shadow-xl">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/55 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="relative w-64 max-w-[82vw] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25 cursor-pointer"
              aria-label="Đóng menu"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Frosted Glass Top Bar with Back Button + Dynamic Breadcrumbs */}
        <header className="sticky top-0 z-30 px-3 pt-2.5 sm:px-6 lg:px-8">
          <div className="admin-glass-bar mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 sm:px-4">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              {/* Mobile Menu Button */}
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="flex lg:hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#dccdba] bg-white/80 text-[#105000] active:scale-95 cursor-pointer"
                aria-label="Mở menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Smart Back Button (shown on subpages) */}
              {backHref && (
                <button
                  type="button"
                  onClick={() => router.push(backHref)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#dccdba] bg-white/85 px-2.5 py-1.5 text-xs font-bold text-[#105000] shadow-2xs transition-all duration-150 hover:bg-[#eaf2e1] hover:border-[#105000]/30 active:scale-95 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Quay lại</span>
                </button>
              )}

              {/* Dynamic Breadcrumbs */}
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-1 text-xs font-semibold"
              >
                {crumbs.map((c, idx) => {
                  const isLast = idx === crumbs.length - 1;
                  return (
                    <div
                      key={`${c.label}-${idx}`}
                      className="flex min-w-0 items-center gap-1"
                    >
                      {idx > 0 && (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#5e6b60]/60" />
                      )}
                      {c.href && !isLast ? (
                        <Link
                          href={c.href}
                          className="truncate text-[#5e6b60] transition-colors hover:text-[#105000] hover:underline"
                        >
                          {c.label}
                        </Link>
                      ) : (
                        <span className="truncate font-bold text-[#1e2a1f]">
                          {c.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </nav>
            </div>

            {/* Right Cluster: Public Site Link + Role Pill */}
            <div className="flex shrink-0 items-center gap-2">
              <a
                href="https://canthogreenexpo.com"
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#dccdba] bg-white/80 px-3 py-1.5 text-[11px] font-bold text-[#105000] transition hover:bg-[#eaf2e1]"
              >
                <span>Xem trang web</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <span className="rounded-full bg-gradient-to-r from-[#002a15] to-[#105000] px-2.5 py-1 text-[10px] font-bold text-[#ffcf82] shadow-2xs">
                {user.role}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Self Password Change Modal (Frosted Glass) */}
      {pwdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
          onClick={() => setPwdOpen(false)}
        >
          <div
            className="admin-glass-card w-full max-w-md rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1e2a1f]">
                Đổi mật khẩu tài khoản
              </h2>
              <button
                type="button"
                onClick={() => setPwdOpen(false)}
                className="rounded-full p-1.5 text-[#5e6b60] hover:bg-black/5 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} noValidate className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Mật khẩu hiện tại *
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#dccdba] bg-white/90 px-3 py-2 text-sm outline-none focus:border-[#105000]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Mật khẩu mới (tối thiểu 10 ký tự) *
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`w-full rounded-xl border bg-white/90 px-3 py-2 text-sm outline-none ${
                    newPassword.length > 0 && newPassword.length < 10
                      ? "border-red-400 focus:border-red-500"
                      : "border-[#dccdba] focus:border-[#105000]"
                  }`}
                />
                {newPassword.length > 0 && newPassword.length < 10 && (
                  <p className="mt-1 text-[11px] font-semibold text-red-600">
                    Cần tối thiểu 10 ký tự ({newPassword.length}/10).
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdOpen(false)}
                  className="rounded-xl border border-[#dccdba] bg-white px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={
                    savingPwd || !currentPassword || newPassword.length < 10
                  }
                  className="rounded-xl bg-gradient-to-r from-[#002a15] to-[#105000] px-4 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-45 cursor-pointer"
                >
                  {savingPwd ? "Đang lưu..." : "Cập nhật mật khẩu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
