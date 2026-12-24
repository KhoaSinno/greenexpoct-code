import { NextRequest, NextResponse } from "next/server";
import { CreateMediaJobSchema } from "@greenexpo/contracts/schemas";
import { Prisma, prisma } from "@greenexpo/db";
import { enqueueMediaJob } from "@greenexpo/db/queue";
import { requirePermission, writeAuditLog } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "media:read");
  if (!auth.ok) return auth.response;

  const jobs = await prisma.mediaJob.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ ok: true, jobs });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "media:upload");
  if (!auth.ok) return auth.response;

  const parsed = CreateMediaJobSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Thông số Media Job không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { type, entityType, entityId, sourceKey, options } = parsed.data;
  const job = await prisma.mediaJob.create({
    data: {
      type,
      entityType,
      entityId,
      sourceKey,
      options: options as Prisma.InputJsonValue,
      status: "QUEUED",
      progress: 0,
    },
  });

  await enqueueMediaJob({
    jobId: job.id,
    type,
    entityType,
    entityId,
    sourceKey,
    options,
  });

  await writeAuditLog({
    req,
    session: auth.session,
    action: `ENQUEUE_${type}`,
    entityType,
    entityId,
    detail: { jobId: job.id, sourceKey },
  });

  return NextResponse.json({ ok: true, job }, { status: 201 });
}
