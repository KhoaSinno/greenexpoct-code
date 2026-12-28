"use client";

import { useState } from "react";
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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#002a15] text-[#e6efe1]">
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F7F4EA] p-0.5 shadow-xs overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo_ct.webp"
              alt="CANTHO GREEN EXPO 2027"
              className="h-full w-full rounded-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-bold uppercase tracking-wider text-[#ffcf82]">
              GREEN EXPO 2027
            </p>
            <p className="truncate text-xs font-semibold text-white">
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
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                          active
                            ? "bg-[#105000] text-[#ffcf82] shadow-sm"
                            : "text-white/80 hover:bg-white/10 hover:text-white"
                        }`}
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
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-[#ffcf82]/70">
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
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                            active
                              ? "bg-[#105000] text-[#ffcf82] shadow-sm"
                              : "text-white/80 hover:bg-white/10 hover:text-white"
                          }`}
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
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                          active
                            ? "bg-[#105000] text-[#ffcf82]"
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

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 rounded-xl bg-white/5 p-3">
          <span
            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isSuperAdmin
                ? "bg-[#ffcf82] text-[#2a1d03]"
                : "bg-[#105000] text-[#c6ea8f]"
            }`}
          >
            {user.role}
          </span>
          <p className="mt-1 truncate text-xs font-medium text-white/90">
            {user.email}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPwdOpen(true)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-white/15 cursor-pointer"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Đổi MK</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-500/20 px-2.5 py-2 text-[11px] font-semibold text-red-200 hover:bg-red-500/30 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Thoát</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] bg-[#faf4ee] text-[#1e2a1f]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block sticky top-0 h-[100dvh]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/50 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="relative w-64 max-w-[82vw] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-lg bg-white/10 p-1.5 text-white"
              aria-label="Đóng menu"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#eadfd1] bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex items-center gap-2 rounded-xl border border-[#dccdba] px-3 py-1.5 text-xs font-bold text-[#105000]"
          >
            <Menu className="h-4 w-4" />
            <span>Menu</span>
          </button>
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo_ct.webp"
              alt="Logo"
              className="h-6 w-6 rounded-md object-contain"
            />
            <span className="text-xs font-bold text-[#105000]">
              CANTHO GREEN EXPO
            </span>
          </div>
          <span className="rounded-full bg-[#105000] px-2 py-0.5 text-[10px] font-bold text-[#ffcf82]">
            {user.role}
          </span>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Self Password Change Modal */}
      {pwdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setPwdOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#eadfd1] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1e2a1f]">
                Đổi mật khẩu tài khoản
              </h2>
              <button
                type="button"
                onClick={() => setPwdOpen(false)}
                className="rounded-lg p-1 text-[#5e6b60] hover:bg-[#f5eee4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Mật khẩu hiện tại
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm outline-none focus:border-[#105000]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Mật khẩu mới (tối thiểu 10 ký tự)
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#dccdba] px-3 py-2 text-sm outline-none focus:border-[#105000]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdOpen(false)}
                  className="rounded-xl border border-[#dccdba] px-4 py-2 text-xs font-bold"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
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
