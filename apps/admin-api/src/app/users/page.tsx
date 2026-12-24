"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UserPlus, ShieldAlert, ArrowLeft } from "lucide-react";
import type { AdminUserDTO } from "@greenexpo/contracts/types";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserDTO[]>([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  async function loadUsers() {
    const res = await fetch("/api/admin/users");
    if (res.status === 403) {
      setError("Chỉ tài khoản SUPER_ADMIN mới có quyền truy cập trang này.");
      return;
    }
    const data = await res.json();
    if (data.ok) setUsers(data.users);
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, fullName, password, role: "ADMIN" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Không thể tạo tài khoản.");
      return;
    }
    setEmail("");
    setFullName("");
    setPassword("");
    setMsg(`Đã tạo tài khoản ADMIN: ${data.user.email}`);
    loadUsers();
  }

  async function toggleActive(u: AdminUserDTO) {
    setError("");
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    if (res.ok) loadUsers();
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#105000] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Quay lại Dashboard</span>
      </Link>

      <h1 className="mb-6 text-xl font-bold">
        Quản lý Tài khoản Admin (SUPER_ADMIN Only)
      </h1>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {msg && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {msg}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-[#eadfd1] bg-white p-5 sm:grid-cols-3"
      >
        <input
          type="text"
          required
          placeholder="Họ tên (VD: BTC Cần Thơ)"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
        />
        <input
          type="email"
          required
          placeholder="Email tài khoản ADMIN"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
        />
        <input
          type="password"
          required
          minLength={10}
          placeholder="Mật khẩu (>= 10 ký tự)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-xl border border-[#dccdba] px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white sm:col-span-3"
        >
          <UserPlus className="h-4 w-4" />
          <span>Tạo tài khoản ADMIN bàn giao cho khách</span>
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-[#eadfd1] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Tài khoản</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-bold text-[#1e2a1f]">{u.fullName}</p>
                  <p className="text-[#5e6b60]">{u.email}</p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      u.role === "SUPER_ADMIN"
                        ? "bg-[#105000] text-[#ffcf82]"
                        : "bg-[#eaf2e1] text-[#105000]"
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {u.isActive ? (
                    <span className="font-semibold text-emerald-700">Đang hoạt động</span>
                  ) : (
                    <span className="font-semibold text-red-600">Đã khóa (Thu hồi phiên)</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {u.role !== "SUPER_ADMIN" && (
                    <button
                      type="button"
                      onClick={() => toggleActive(u)}
                      className="rounded-lg border border-[#dccdba] px-3 py-1 font-bold hover:bg-[#f5eee4]"
                    >
                      {u.isActive ? "Khóa ngay" : "Mở khóa"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
