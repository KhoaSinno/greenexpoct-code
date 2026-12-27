"use client";

import { useEffect, useState } from "react";
import { Trash2, HardDrive } from "lucide-react";

interface MediaRow {
  id: string;
  storageKey: string;
  publicUrl: string;
  kind: string;
  sizeBytes: number;
  status: "ACTIVE" | "ORPHAN";
  createdAt: string;
}

function formatMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaManagerClient() {
  const [assets, setAssets] = useState<MediaRow[]>([]);
  const [summary, setSummary] = useState({
    activeCount: 0,
    activeBytes: 0,
    orphanCount: 0,
    orphanBytes: 0,
  });
  const [cleaning, setCleaning] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    const res = await fetch("/api/admin/media");
    const data = await res.json();
    if (data.ok) {
      setAssets(data.assets);
      setSummary(data.summary);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCleanup() {
    if (
      !confirm(
        `Xóa vĩnh viễn ${summary.orphanCount} tài nguyên ORPHAN (${formatMB(summary.orphanBytes)}) khỏi Cloudflare R2?`
      )
    ) {
      return;
    }
    setCleaning(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/media/cleanup", { method: "POST" });
      const data = await res.json();
      if (data.ok) {
        setMsg(
          `Đã dọn sạch ${data.deletedObjects} file/thư mục rác, giải phóng ${formatMB(data.freedBytes)}.`
        );
        load();
      }
    } finally {
      setCleaning(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1e2a1f]">
            Kho Media Cloudflare R2 (SUPER_ADMIN)
          </h1>
          <p className="text-xs text-[#5e6b60]">
            Đang sử dụng: <strong>{summary.activeCount}</strong> file ({formatMB(summary.activeBytes)}) · Rác (ORPHAN): <strong>{summary.orphanCount}</strong> ({formatMB(summary.orphanBytes)})
          </p>
        </div>
        <button
          type="button"
          disabled={cleaning || summary.orphanCount === 0}
          onClick={handleCleanup}
          className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
          <span>{cleaning ? "Đang dọn R2..." : "Dọn toàn bộ file rác (ORPHAN)"}</span>
        </button>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {msg}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Storage Key</th>
              <th className="px-4 py-3">Loại</th>
              <th className="px-4 py-3">Dung lượng</th>
              <th className="px-4 py-3">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {assets.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-mono text-[11px] max-w-md truncate">
                  <div className="flex items-center gap-2">
                    <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#105000]" />
                    <a
                      href={a.publicUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate hover:underline"
                    >
                      {a.storageKey}
                    </a>
                  </div>
                </td>
                <td className="px-4 py-3 font-semibold">{a.kind}</td>
                <td className="px-4 py-3">{formatMB(a.sizeBytes)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      a.status === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {a.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
