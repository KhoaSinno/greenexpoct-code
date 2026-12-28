"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save } from "lucide-react";
import { slugifyVietnamese } from "@/lib/cdn";
import { useToast } from "./ToastProvider";

export interface CategoryRow {
  id: string;
  slug: string;
  accentColor: string;
  sortOrder: number;
  isActive: boolean;
  viName: string;
  viDesc: string;
  enName: string;
  enDesc: string;
  articleCount: number;
}

export function NewsCategoriesClient({
  initialCategories,
}: {
  initialCategories: CategoryRow[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState(initialCategories);
  const [viName, setViName] = useState("");
  const [enName, setEnName] = useState("");
  const [accentColor, setAccentColor] = useState("#105000");
  const [saving, setSaving] = useState(false);

  const newSlug = slugifyVietnamese(viName);
  const nameError =
    viName.length > 0 && viName.trim().length < 2
      ? "Tên chuyên mục cần tối thiểu 2 ký tự."
      : newSlug && rows.some((r) => r.slug === newSlug)
        ? "Chuyên mục này đã tồn tại."
        : "";

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!viName.trim()) return;
    setSaving(true);
    try {
      const slug = slugifyVietnamese(viName);
      const translations = [
        { locale: "vi", name: viName.trim(), description: "" },
        ...(enName.trim()
          ? [{ locale: "en", name: enName.trim(), description: "" }]
          : []),
      ];
      const res = await fetch("/api/admin/news-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          accentColor,
          sortOrder: rows.length + 1,
          isActive: true,
          translations,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Không thể tạo chuyên mục.");
        return;
      }
      setViName("");
      setEnName("");
      toast.success(`Đã thêm chuyên mục "${viName.trim()}".`);
      router.refresh();
      const c = data.category;
      const vi = c.translations.find((t: { locale: string }) => t.locale === "vi");
      const en = c.translations.find((t: { locale: string }) => t.locale === "en");
      setRows((prev) => [
        ...prev,
        {
          id: c.id,
          slug: c.slug,
          accentColor: c.accentColor,
          sortOrder: c.sortOrder,
          isActive: c.isActive,
          viName: vi?.name || c.slug,
          viDesc: vi?.description || "",
          enName: en?.name || "",
          enDesc: en?.description || "",
          articleCount: 0,
        },
      ]);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveRow(row: CategoryRow) {
    const res = await fetch(`/api/admin/news-categories/${row.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: row.slug,
        accentColor: row.accentColor,
        sortOrder: row.sortOrder,
        isActive: row.isActive,
        translations: [
          { locale: "vi", name: row.viName, description: row.viDesc },
          ...(row.enName.trim()
            ? [{ locale: "en", name: row.enName, description: row.enDesc }]
            : []),
        ],
      }),
    });
    if (res.ok) {
      toast.success(`Đã cập nhật chuyên mục "${row.viName}".`);
      router.refresh();
    } else {
      const data = await res.json().catch(() => null);
      toast.error(data?.error || "Không thể cập nhật chuyên mục.");
    }
  }

  async function handleDelete(row: CategoryRow) {
    if (!confirm(`Xóa chuyên mục "${row.viName}"?`)) return;
    const res = await fetch(`/api/admin/news-categories/${row.id}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast.error(data?.error || "Không thể xóa chuyên mục.");
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== row.id));
    toast.success(`Đã xóa chuyên mục "${row.viName}".`);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleCreate}
        noValidate
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#eadfd1] bg-white p-4 sm:grid-cols-4 items-start"
      >
        <div>
          <input
            type="text"
            placeholder="Tên chuyên mục (Tiếng Việt)"
            value={viName}
            onChange={(e) => setViName(e.target.value)}
            className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
              nameError
                ? "border-red-400 focus:border-red-500"
                : "border-[#dccdba] focus:border-[#105000]"
            }`}
          />
          {nameError && (
            <p className="mt-1 text-[11px] font-semibold text-red-600">
              {nameError}
            </p>
          )}
        </div>
        <input
          type="text"
          placeholder="Category Name (English)"
          value={enName}
          onChange={(e) => setEnName(e.target.value)}
          className="rounded-xl border border-[#dccdba] px-3 py-2 text-xs outline-none focus:border-[#105000]"
        />
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={accentColor}
            onChange={(e) => setAccentColor(e.target.value)}
            className="h-9 w-12 rounded-lg border border-[#dccdba] p-1 cursor-pointer"
          />
          <span className="font-mono text-xs text-[#5e6b60]">{accentColor}</span>
        </div>
        <button
          type="submit"
          disabled={saving || !viName.trim() || Boolean(nameError)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#105000] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a3a14] disabled:opacity-45 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm chuyên mục</span>
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#eadfd1] bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Thứ tự</th>
              <th className="px-4 py-3">Tên Tiếng Việt</th>
              <th className="px-4 py-3">Tên Tiếng Anh</th>
              <th className="px-4 py-3">Màu</th>
              <th className="px-4 py-3">Bài viết</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {rows.map((row, idx) => (
              <tr key={row.id}>
                <td className="px-4 py-2.5 w-20">
                  <input
                    type="number"
                    value={row.sortOrder}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, sortOrder: val } : r
                        )
                      );
                    }}
                    className="w-16 rounded-lg border border-[#dccdba] px-2 py-1 text-xs"
                  />
                </td>
                <td className="px-4 py-2.5">
                  <input
                    type="text"
                    value={row.viName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, viName: val } : r
                        )
                      );
                    }}
                    className="w-full rounded-lg border border-[#dccdba] px-2.5 py-1 text-xs font-semibold"
                  />
                </td>
                <td className="px-4 py-2.5">
                  <input
                    type="text"
                    value={row.enName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, enName: val } : r
                        )
                      );
                    }}
                    className="w-full rounded-lg border border-[#dccdba] px-2.5 py-1 text-xs"
                  />
                </td>
                <td className="px-4 py-2.5">
                  <input
                    type="color"
                    value={row.accentColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, accentColor: val } : r
                        )
                      );
                    }}
                    className="h-7 w-10 rounded border border-[#dccdba] p-0.5 cursor-pointer"
                  />
                </td>
                <td className="px-4 py-2.5 font-mono text-[#5e6b60]">
                  {row.articleCount}
                </td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSaveRow(row)}
                      title="Lưu thay đổi"
                      className="rounded-lg p-1.5 text-[#105000] hover:bg-[#eaf2e1] cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={row.articleCount > 0}
                      onClick={() => handleDelete(row)}
                      title={
                        row.articleCount > 0
                          ? "Không thể xóa chuyên mục đang có bài viết"
                          : "Xóa chuyên mục"
                      }
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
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
    </div>
  );
}
