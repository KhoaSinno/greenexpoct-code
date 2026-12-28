"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export default function AdminLoginPage() {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Đăng nhập thất bại.");
        setLoading(false);
        return;
      }
      toast.success("Đăng nhập thành công.");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Không thể kết nối máy chủ quản trị.");
      setLoading(false);
    }
  }

  return (
    <main className="admin-sidebar-gradient relative flex min-h-[100dvh] items-center justify-center overflow-hidden p-4">
      {/* Subtle Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#c6ea8f]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#ffcf82]/15 blur-3xl"
      />

      <div className="admin-glass-card admin-page-enter relative z-10 w-full max-w-md rounded-3xl p-7 sm:p-8">
        <div className="mb-6 flex items-center gap-3.5">
          <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#F7F4EA] p-1 border border-[#eadfd1] shadow-md overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo_ct.webp"
              alt="CANTHO GREEN EXPO 2027"
              className="h-full w-full rounded-full object-contain"
            />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#105000]">
              CANTHO GREEN EXPO 2027
            </p>
            <h1 className="text-xl font-extrabold text-[#1e2a1f]">
              Admin CMS Studio
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#5e6b60]">
              Email quản trị
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@canthogreenexpo.com"
              className="w-full rounded-xl border border-[#dccdba] bg-white/90 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#105000] focus:ring-2 focus:ring-[#105000]/15"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#5e6b60]">
              Mật khẩu
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#dccdba] bg-white/90 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#105000] focus:ring-2 focus:ring-[#105000]/15"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002a15] to-[#105000] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            <Lock className="h-4 w-4 text-[#ffcf82]" />
            <span>{loading ? "Đang xác thực..." : "Đăng nhập quản trị"}</span>
          </button>
        </form>
      </div>
    </main>
  );
}
