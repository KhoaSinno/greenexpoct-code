"use client";

import { useEffect, useMemo, useState } from "react";
import { UserPlus, Trash2, X, Lock, Unlock, AlertCircle } from "lucide-react";
import type { AdminUserDTO } from "@greenexpo/contracts/types";
import { useToast } from "./ToastProvider";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function UsersManagerClient() {
  const toast = useToast();
  const [users, setUsers] = useState<AdminUserDTO[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({
    fullName: false,
    email: false,
    password: false,
  });

  async function loadUsers() {
    const res = await fetch("/api/admin/users");
    if (res.status === 403) {
      toast.error("Chỉ tài khoản SUPER_ADMIN mới có quyền truy cập trang này.");
      return;
    }
    const data = await res.json();
    if (data.ok) setUsers(data.users);
  }

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errors = useMemo(() => {
    const errs: { fullName?: string; email?: string; password?: string } = {};
    const nameTrim = fullName.trim();
    const emailTrim = email.trim().toLowerCase();

    if (!nameTrim) {
      errs.fullName = "Vui lòng nhập họ tên.";
    } else if (nameTrim.length < 2) {
      errs.fullName = "Họ tên phải có ít nhất 2 ký tự.";
    }

    if (!emailTrim) {
      errs.email = "Vui lòng nhập email quản trị.";
    } else if (!EMAIL_RE.test(emailTrim)) {
      errs.email = "Định dạng email không hợp lệ.";
    } else if (users.some((u) => u.email.toLowerCase() === emailTrim)) {
      errs.email = "Email này đã tồn tại trong hệ thống.";
    }

    if (!password) {
      errs.password = "Vui lòng nhập mật khẩu.";
    } else if (password.length < 10) {
      errs.password = `Mật khẩu tối thiểu 10 ký tự (hiện tại ${password.length}/10).`;
    }

    return errs;
  }, [fullName, email, password, users]);

  const isFormValid =
    !errors.fullName && !errors.email && !errors.password;

  function openModal() {
    setFullName("");
    setEmail("");
    setPassword("");
    setTouched({ fullName: false, email: false, password: false });
    setModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ fullName: true, email: true, password: true });
    if (!isFormValid) {
      toast.error("Vui lòng kiểm tra lại các trường báo lỗi.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim(),
          password,
          role: "ADMIN",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Không thể tạo tài khoản.");
        return;
      }
      toast.success(`Đã tạo tài khoản ADMIN: ${data.user.email}`);
      setModalOpen(false);
      await loadUsers();
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(u: AdminUserDTO) {
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        toast.success(
          u.isActive ? `Đã khóa tài khoản ${u.email}` : `Đã mở khóa ${u.email}`
        );
        await loadUsers();
      } else {
        toast.error(data?.error || "Không thể cập nhật trạng thái tài khoản.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(u: AdminUserDTO) {
    if (!confirm(`Xóa vĩnh viễn tài khoản ADMIN "${u.email}"?`)) return;
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error || "Không thể xóa tài khoản.");
        return;
      }
      toast.success(`Đã xóa tài khoản ${u.email}.`);
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[#1e2a1f]">
          Tài khoản Admin ({users.length})
        </h1>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002a15] to-[#105000] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110 active:scale-95 cursor-pointer"
        >
          <UserPlus className="h-4 w-4 text-[#ffcf82]" />
          <span>Thêm Admin</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#eadfd1] bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Tài khoản</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-[#faf4ee]/60">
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
                    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                      Đang hoạt động
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
                      Đã khóa
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {u.role !== "SUPER_ADMIN" && (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => toggleActive(u)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#dccdba] px-2.5 py-1.5 font-bold text-[#1e2a1f] transition hover:bg-[#f5eee4] disabled:opacity-50 cursor-pointer"
                      >
                        {u.isActive ? (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            <span>Khóa ngay</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="h-3.5 w-3.5 text-emerald-700" />
                            <span>Mở khóa</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => handleDelete(u)}
                        title="Xóa tài khoản (chỉ cho phép khi chưa liên kết dữ liệu)"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 transition hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Admin Popup Overlay Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="admin-glass-card admin-page-enter w-full max-w-md rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-[#002a15] to-[#105000] text-[#ffcf82]">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1e2a1f]">
                    Thêm tài khoản Admin
                  </h2>
                  <p className="text-[11px] text-[#5e6b60]">
                    Tài khoản bàn giao vận hành nội dung cho khách
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-[#5e6b60] hover:bg-black/5 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} noValidate className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Họ tên *
                </label>
                <input
                  type="text"
                  placeholder="VD: Ban tổ chức Cần Thơ"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setTouched((t) => ({ ...t, fullName: true }));
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
                  className={`w-full rounded-xl border bg-white/90 px-3 py-2 text-sm outline-none transition ${
                    touched.fullName && errors.fullName
                      ? "border-red-400 focus:border-red-500"
                      : "border-[#dccdba] focus:border-[#105000]"
                  }`}
                />
                {touched.fullName && errors.fullName && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{errors.fullName}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Email đăng nhập *
                </label>
                <input
                  type="email"
                  placeholder="admin@canthogreenexpo.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setTouched((t) => ({ ...t, email: true }));
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  className={`w-full rounded-xl border bg-white/90 px-3 py-2 text-sm outline-none transition ${
                    touched.email && errors.email
                      ? "border-red-400 focus:border-red-500"
                      : "border-[#dccdba] focus:border-[#105000]"
                  }`}
                />
                {touched.email && errors.email && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{errors.email}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5e6b60]">
                  Mật khẩu (tối thiểu 10 ký tự) *
                </label>
                <input
                  type="password"
                  placeholder="Nhập mật khẩu mạnh..."
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setTouched((t) => ({ ...t, password: true }));
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  className={`w-full rounded-xl border bg-white/90 px-3 py-2 text-sm outline-none transition ${
                    touched.password && errors.password
                      ? "border-red-400 focus:border-red-500"
                      : "border-[#dccdba] focus:border-[#105000]"
                  }`}
                />
                {touched.password && errors.password && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{errors.password}</span>
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#dccdba] bg-white px-4 py-2 text-xs font-bold text-[#1e2a1f] hover:bg-[#faf4ee] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting || !isFormValid}
                  className="rounded-xl bg-gradient-to-r from-[#002a15] to-[#105000] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-45 cursor-pointer"
                >
                  {submitting ? "Đang tạo..." : "Tạo tài khoản"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
