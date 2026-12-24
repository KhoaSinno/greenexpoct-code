"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Lock } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại.");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ quản trị.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#eadfd1] bg-white p-7 shadow-lg">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#105000] text-[#ffcf82]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#105000]">
              CANTHO GREEN EXPO 2027
            </p>
            <h1 className="text-lg font-bold text-[#1e2a1f]">
              Admin Control Plane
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

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#105000] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0a3a14] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? "Đang xác thực..." : "Đăng nhập quản trị"}</span>
          </button>
        </form>
      </div>
    </main>
  );
}
