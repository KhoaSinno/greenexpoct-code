import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@greenexpo/db";
import { enqueueMediaJob, type MediaJobPayload } from "@greenexpo/db/queue";
import { requirePermission, writeAuditLog } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
  const auth = await requirePermission(req, "media:upload");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.mediaJob.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Không tìm thấy tiến trình." }, { status: 404 });
  }
  if (existing.status !== "FAILED") {
    return NextResponse.json(
      { error: "Chỉ có thể chạy lại tiến trình đang ở trạng thái FAILED." },
      { status: 400 }
    );
  }

  const updated = await prisma.mediaJob.update({
    where: { id },
    data: {
      status: "QUEUED",
      progress: 0,
      errorLog: null,
      startedAt: null,
      finishedAt: null,
    },
  });

  await enqueueMediaJob({
    jobId: updated.id,
    type: updated.type,
    entityType: updated.entityType as MediaJobPayload["entityType"],
    entityId: updated.entityId,
    sourceKey: updated.sourceKey,
    options: (updated.options ?? {}) as MediaJobPayload["options"],
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: "RETRY_MEDIA_JOB",
    entityType: "MediaJob",
    entityId: updated.id,
    detail: { type: updated.type },
  });

  return NextResponse.json({ ok: true, job: updated });
}
