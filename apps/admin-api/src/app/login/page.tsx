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
    <main className="flex min-h-[100dvh] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#eadfd1] bg-white p-7 shadow-lg">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F7F4EA] p-1 border border-[#eadfd1] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo_ct.webp"
              alt="CANTHO GREEN EXPO 2027"
              className="h-full w-full rounded-full object-contain"
            />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#105000]">
              CANTHO GREEN EXPO 2027
            </p>
            <h1 className="text-lg font-bold text-[#1e2a1f]">
              Admin CMS Studio
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
              Email quản trị
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@canthogreenexpo.com"
              className="w-full rounded-xl border border-[#dccdba] px-3.5 py-2.5 text-sm outline-none focus:border-[#105000]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
              Mật khẩu
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#dccdba] px-3.5 py-2.5 text-sm outline-none focus:border-[#105000]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#105000] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0a3a14] disabled:opacity-60 cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? "Đang xác thực..." : "Đăng nhập quản trị"}</span>
          </button>
        </form>
      </div>
    </main>
  );
}
