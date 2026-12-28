"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
} from "lucide-react";
import { useToast } from "./ToastProvider";

export interface TourRowItem {
  id: string;
  slug: string;
  title: string;
  thumbnailUrl: string;
  linkedCount: number;
  hasVi: boolean;
  hasEn: boolean;
  status: "PUBLISHED" | "DRAFT";
}

export function ToursTableClient({
  initialRows,
  publicSiteUrl = "https://canthogreenexpo.com",
}: {
  initialRows: TourRowItem[];
  publicSiteUrl?: string;
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState<TourRowItem[]>(initialRows);
  const [busyId, setBusyId] = useState<string | null>(null);

  const base = publicSiteUrl.replace(/\/+$/, "");

  async function toggleStatus(row: TourRowItem) {
    const nextStatus = row.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setBusyId(row.id);
    setRows((prev) =>
      prev.map((r) => (r.id === row.id ? { ...r, status: nextStatus } : r))
    );
    try {
      const res = await fetch(`/api/admin/tours/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error();
      toast.success(
        nextStatus === "PUBLISHED"
          ? `Đã chuyển "${row.title}" sang Xuất bản.`
          : `Đã chuyển "${row.title}" sang Nháp.`
      );
    } catch {
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, status: row.status } : r))
      );
      toast.error("Không thể cập nhật trạng thái.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(row: TourRowItem) {
    if (!confirm(`Xóa khu vực 360° "${row.title}"?`)) return;
    setBusyId(row.id);
    try {
      const res = await fetch(`/api/admin/tours/${row.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      toast.success(`Đã xóa "${row.title}".`);
    } catch {
      toast.error("Không thể xóa khu vực 360°.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white shadow-xs">
      <table className="w-full text-left text-xs">
        <thead className="bg-[#f5eee4] text-[#5e6b60]">
          <tr>
            <th className="px-4 py-3">Khu vực 360°</th>
            <th className="px-4 py-3">Sản phẩm gắn kết</th>
            <th className="px-4 py-3">Ngôn ngữ</th>
            <th className="px-4 py-3">Trạng thái</th>
            <th className="px-4 py-3 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eadfd1]">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-[#faf4ee]/60">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#eadfd1] bg-[#faf4ee] flex items-center justify-center">
                    {row.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.thumbnailUrl}
                        alt={row.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4 text-[#5e6b60]/40" />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Link
                      href={`/tours/${row.id}`}
                      className="font-bold text-[#1e2a1f] hover:text-[#105000] truncate max-w-[260px] sm:max-w-[340px]"
                    >
                      {row.title}
                    </Link>
                    <a
                      href={`${base}/trai-nghiem-360/${row.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Mở trang Tour 360°"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#5e6b60] hover:bg-[#eaf2e1] hover:text-[#105000]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </td>

              <td className="px-4 py-3 font-semibold text-[#5e6b60]">
                {row.linkedCount} sản phẩm
              </td>

              <td className="px-4 py-3">
                <div className="inline-flex overflow-hidden rounded-full border border-[#dccdba] text-[10px] font-bold">
                  <span
                    className={`px-2.5 py-0.5 ${
                      row.hasVi
                        ? "bg-[#105000] text-white"
                        : "bg-gray-100 text-gray-400"
                    }`}
                  >
                    VI
                  </span>
                  <span
                    className={`border-l border-white/25 px-2.5 py-0.5 ${
                      row.hasEn
                        ? "bg-[#105000] text-white"
                        : "bg-gray-100 text-gray-400"
                    }`}
                  >
                    EN
                  </span>
                </div>
              </td>

              <td className="px-4 py-3">
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() => toggleStatus(row)}
                  title="Bấm để chuyển nhanh Xuất bản / Nháp"
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer disabled:opacity-60 ${
                    row.status === "PUBLISHED"
                      ? "bg-[#eaf2e1] text-[#105000] hover:bg-[#d8e8c8]"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {row.status === "PUBLISHED" ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Xuất bản</span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-3 w-3" />
                      <span>Nháp</span>
                    </>
                  )}
                </button>
              </td>

              <td className="px-4 py-3 text-right">
                <div className="inline-flex items-center gap-1.5">
                  <Link
                    href={`/tours/${row.id}`}
                    title="Chỉnh sửa"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dccdba] text-[#105000] hover:bg-[#eaf2e1]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => handleDelete(row)}
                    title="Xóa khu vực 360°"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
