"use client";

import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, AlertCircle, RotateCw } from "lucide-react";

interface JobState {
  id: string;
  type: string;
  status: "QUEUED" | "PROCESSING" | "DONE" | "FAILED";
  progress: number;
  errorLog: string | null;
  resultJson: Record<string, unknown> | null;
}

interface JobProgressBadgeProps {
  jobId: string;
  onComplete?: (job: JobState) => void;
}

export function JobProgressBadge({ jobId, onComplete }: JobProgressBadgeProps) {
  const [job, setJob] = useState<JobState | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function poll() {
      try {
        const res = await fetch(`/api/admin/jobs/${jobId}`);
        const data = await res.json();
        if (!active || !data.ok) return;
        const next: JobState = data.job;
        setJob(next);
        if (next.status === "QUEUED" || next.status === "PROCESSING") {
          timer = setTimeout(poll, 2000);
        } else if (next.status === "DONE" && onComplete) {
          onComplete(next);
        }
      } catch {
        if (active) timer = setTimeout(poll, 4000);
      }
    }

    poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [jobId, onComplete]);

  async function handleRetry() {
    setRetrying(true);
    try {
      const res = await fetch(`/api/admin/jobs/${jobId}/retry`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.job) {
        setJob(data.job);
      }
    } finally {
      setRetrying(false);
    }
  }

  if (!job) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-[#f5eee4] px-3 py-2 text-xs text-[#5e6b60]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Đang kết nối tiến trình xử lý...</span>
      </div>
    );
  }

  if (job.status === "DONE") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>Hoàn tất {job.type} (100%)</span>
      </div>
    );
  }

  if (job.status === "FAILED") {
    return (
      <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-bold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Lỗi xử lý {job.type}
          </span>
          <button
            type="button"
            disabled={retrying}
            onClick={handleRetry}
            className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-800 cursor-pointer"
          >
            <RotateCw className="h-3 w-3" />
            <span>Thử lại</span>
          </button>
        </div>
        {job.errorLog && (
          <pre className="max-h-24 overflow-auto rounded bg-white/80 p-2 font-mono text-[10px] text-red-700">
            {job.errorLog}
          </pre>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 rounded-xl border border-[#105000]/20 bg-[#eaf2e1] p-3 text-xs">
      <div className="flex items-center justify-between font-bold text-[#105000]">
        <span className="flex items-center gap-1.5">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {job.status === "QUEUED"
            ? `Đang chờ Worker (${job.type})...`
            : `Đang xử lý ${job.type}...`}
        </span>
        <span>{job.progress}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white">
        <div
          className="h-full rounded-full bg-[#105000] transition-all"
          style={{ width: `${Math.max(5, job.progress)}%` }}
        />
      </div>
    </div>
  );
}
