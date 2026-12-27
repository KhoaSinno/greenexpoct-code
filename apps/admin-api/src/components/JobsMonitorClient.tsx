"use client";

import { useEffect, useState } from "react";
import { RotateCw, RefreshCw } from "lucide-react";

interface JobRow {
  id: string;
  type: string;
  status: "QUEUED" | "PROCESSING" | "DONE" | "FAILED";
  progress: number;
  attempts: number;
  entityType: string;
  sourceKey: string;
  errorLog: string | null;
  createdAt: string;
}

export function JobsMonitorClient() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch("/api/admin/jobs");
    const data = await res.json();
    if (data.ok) setJobs(data.jobs);
    setLoading(false);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  async function retryJob(id: string) {
    await fetch(`/api/admin/jobs/${id}/retry`, { method: "POST" });
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#1e2a1f]">
            Giám sát Tiến trình Media Worker (BullMQ)
          </h1>
          <p className="text-xs text-[#5e6b60]">
            Tự động làm mới mỗi 5 giây · Blender 4.2 + KTX2 UASTC + Streaming 360° Unzip + TTS
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdba] bg-white px-3 py-2 text-xs font-bold cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Làm mới</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#eadfd1] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5eee4] text-[#5e6b60]">
            <tr>
              <th className="px-4 py-3">Loại Job</th>
              <th className="px-4 py-3">Nguồn</th>
              <th className="px-4 py-3">Trạng thái / Tiến độ</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eadfd1]">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-[#5e6b60]">
                  Đang tải danh sách tiến trình...
                </td>
              </tr>
            ) : jobs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-[#5e6b60]">
                  Chưa có tiến trình nào.
                </td>
              </tr>
            ) : (
              jobs.map((j) => (
                <tr key={j.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#1e2a1f]">{j.type}</p>
                    <p className="font-mono text-[10px] text-[#5e6b60]">{j.id}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#5e6b60] max-w-xs truncate">
                    {j.sourceKey}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 font-bold ${
                        j.status === "DONE"
                          ? "bg-emerald-50 text-emerald-700"
                          : j.status === "FAILED"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {j.status} · {j.progress}%
                    </span>
                    {j.errorLog && (
                      <p className="mt-1 max-w-md truncate text-[10px] text-red-600">
                        {j.errorLog}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {j.status === "FAILED" && (
                      <button
                        type="button"
                        onClick={() => retryJob(j.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#105000] px-3 py-1.5 font-bold text-white cursor-pointer"
                      >
                        <RotateCw className="h-3 w-3" />
                        <span>Chạy lại</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
