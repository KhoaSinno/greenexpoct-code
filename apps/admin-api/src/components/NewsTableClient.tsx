"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  Pencil,
  Trash2,
  Star,
  Newspaper,
  Search,
} from "lucide-react";
import { useToast } from "./ToastProvider";

export interface NewsTableRow {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  coverUrl: string;
  status: "DRAFT" | "PUBLISHED";
  isFeatured: boolean;
  isPinned: boolean;
  isSponsored: boolean;
  hasVi: boolean;
  hasEn: boolean;
  publishedAt: string | null;
}

export interface NewsCategoryOption {
  id: string;
  slug: string;
  name: string;
  accentColor: string;
}

export function NewsTableClient({
  initialRows,
  categories,
  publicSiteUrl,
}: {
  initialRows: NewsTableRow[];
  categories: NewsCategoryOption[];
  publicSiteUrl: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState(initialRows);
  const [activeCat, setActiveCat] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = rows.filter((r) => {
    const matchCat = activeCat === "all" || r.categoryId === activeCat;
    const matchQ =
      !query.trim() ||
      r.title.toLowerCase().includes(query.trim().toLowerCase()) ||
      r.categoryName.toLowerCase().includes(query.trim().toLowerCase());
    return matchCat && matchQ;
  });

  async function toggleStatus(row: NewsTableRow) {
    const nextStatus = row.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setBusyId(row.id);
    try {
      const res = await fetch(`/api/admin/news/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        toast.error("Không thể cập nhật trạng thái bài viết.");
        return;
      }
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, status: nextStatus } : r))
      );
      toast.success(
        nextStatus === "PUBLISHED"
          ? `Đã xuất bản "${row.title}"`
          : `Đã chuyển "${row.title}" về Nháp`
      );
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleFeatured(row: NewsTableRow) {
    const next = !row.isFeatured;
    setBusyId(row.id);
    try {
      const res = await fetch(`/api/admin/news/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFeatured: next }),
      });
      if (!res.ok) {
        toast.error("Không thể cập nhật tin tiêu điểm.");
        return;
      }
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, isFeatured: next } : r))
      );
      toast.success(
        next ? "Đã đặt làm Tin tiêu điểm (Hero)." : "Đã bỏ ghim Tin tiêu điểm."
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(row: NewsTableRow) {
    if (!confirm(`Xóa vĩnh viễn bài viết "${row.title}"?`)) return;
    setBusyId(row.id);
    try {
      const res = await fetch(`/api/admin/news/${row.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Không thể xóa bài viết.");
        return;
      }
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      toast.success(`Đã xóa bài viết "${row.title}".`);
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eadfd1] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveCat("all")}
            className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
              activeCat === "all"
                ? "bg-[#105000] text-white"
                : "bg-[#faf4ee] text-[#5e6b60] hover:bg-[#eaf2e1]"
            }`}
          >
            Tất cả ({rows.length})
          </button>
          {categories.map((c) => {
            const active = activeCat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCat(c.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? "bg-[#105000] text-white"
                    : "bg-[#faf4ee] text-[#5e6b60] hover:bg-[#eaf2e1]"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: active ? "#ffcf82" : c.accentColor }}
                />
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5e6b60]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bài viết..."
            className="w-full rounded-xl border border-[#dccdba] bg-[#faf4ee] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#105000] focus:bg-white"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#eadfd1] bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Bài viết</th>
              <th className="px-4 py-3">Chuyên mục</th>
              <th className="px-4 py-3">Ngôn ngữ</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5e6b60]">
                  Chưa có bài viết nào phù hợp.
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const publicUrl = `${publicSiteUrl}/tin-tuc/${row.slug}`;
                const isBusy = busyId === row.id;
                return (
                  <tr key={row.id} className="hover:bg-[#faf4ee]/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-16 shrink-0 overflow-hidden rounded-lg border border-[#eadfd1] bg-[#f5eee4]">
                          {row.coverUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={row.coverUrl}
                              alt={row.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-[#002a15] text-[#ffcf82]/80">
                              <Newspaper className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 max-w-md">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/news/${row.id}`}
                              className="truncate font-bold text-[#1e2a1f] hover:text-[#105000] hover:underline"
                            >
                              {row.title}
                            </Link>
                            <a
                              href={publicUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Mở bài viết trên trang công khai"
                              className="shrink-0 rounded-md p-1 text-[#5e6b60] hover:bg-[#eaf2e1] hover:text-[#105000]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {row.isFeatured && (
                              <span className="rounded-full bg-[#ffcf82]/35 px-2 py-0.5 text-[10px] font-bold text-[#8a5200]">
                                Tiêu điểm
                              </span>
                            )}
                            {row.isPinned && (
                              <span className="rounded-full bg-[#eaf2e1] px-2 py-0.5 text-[10px] font-bold text-[#105000]">
                                Ghim Ticker
                              </span>
                            )}
                            {row.isSponsored && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                Đối tác
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#eadfd1] bg-[#faf4ee] px-2.5 py-0.5 text-[11px] font-semibold text-[#1e2a1f]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: row.categoryColor }}
                        />
                        <span>{row.categoryName}</span>
                      </span>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="inline-flex overflow-hidden rounded-full border border-[#dccdba] text-[10px] font-bold">
                        <span
                          className={`px-2 py-0.5 ${
                            row.hasVi
                              ? "bg-[#105000] text-white"
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          VI
                        </span>
                        <span
                          className={`border-l border-[#dccdba]/60 px-2 py-0.5 ${
                            row.hasEn
                              ? "bg-[#105000] text-white"
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          EN
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => toggleStatus(row)}
                        title="Bấm để chuyển nhanh Xuất bản / Nháp"
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                          row.status === "PUBLISHED"
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {row.status === "PUBLISHED" ? "Xuất bản" : "Nháp"}
                      </button>
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => toggleFeatured(row)}
                          title={
                            row.isFeatured
                              ? "Bỏ Tin tiêu điểm"
                              : "Đặt làm Tin tiêu điểm (Hero)"
                          }
                          className={`rounded-lg p-1.5 transition cursor-pointer ${
                            row.isFeatured
                              ? "bg-[#ffcf82]/35 text-[#a6650d]"
                              : "text-[#5e6b60] hover:bg-[#f5eee4]"
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              row.isFeatured ? "fill-current" : ""
                            }`}
                          />
                        </button>
                        <Link
                          href={`/news/${row.id}`}
                          title="Chỉnh sửa"
                          className="rounded-lg p-1.5 text-[#105000] hover:bg-[#eaf2e1]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(row)}
                          title="Xóa bài viết"
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
