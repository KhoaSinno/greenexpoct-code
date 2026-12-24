import { Worker, Job } from "bullmq";
import { Prisma, prisma } from "@greenexpo/db";
import {
  MEDIA_QUEUE_NAME,
  createBullMqConnection,
  type MediaJobPayload,
} from "@greenexpo/db/queue";
import { invalidateCatalogCache } from "@greenexpo/db/redis";
import { deletePrefix, getActiveStorageDriver } from "@greenexpo/storage";
import { processConvert3DJob } from "./processors/convert-3d";
import { processExtractTour360Job } from "./processors/extract-tour-360";
import { processRenderTtsJob } from "./processors/render-tts";

const WORKER_CONCURRENCY = Math.max(
  1,
  Number(process.env.WORKER_CONCURRENCY || 1)
);

async function executeMediaJob(
  payload: MediaJobPayload,
  bullJob?: Job<MediaJobPayload>
) {
  const { jobId, type, entityType, entityId, sourceKey, options } = payload;

  await prisma.mediaJob.update({
    where: { id: jobId },
    data: {
      status: "PROCESSING",
      startedAt: new Date(),
      attempts: { increment: 1 },
      progress: 5,
    },
  });

  const onProgress = async (pct: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (bullJob) await bullJob.updateProgress(clamped).catch(() => {});
    await prisma.mediaJob
      .update({ where: { id: jobId }, data: { progress: clamped } })
      .catch(() => {});
  };

  try {
    let result: Record<string, unknown> = {};

    if (type === "CONVERT_3D") {
      if (!entityId) throw new Error("Missing productId for CONVERT_3D.");
      result = await processConvert3DJob({
        jobId,
        productId: entityId,
        sourceKey,
        autoGround: options.autoGround !== false,
        losslessKtx2: options.losslessKtx2 !== false,
        onProgress,
      });
    } else if (type === "EXTRACT_TOUR_360") {
      if (!entityId) throw new Error("Missing tourSceneId for EXTRACT_TOUR_360.");
      result = await processExtractTour360Job({
        jobId,
        tourSceneId: entityId,
        sourceKey,
        onProgress,
      });
    } else if (type === "RENDER_TTS") {
      if (!entityId || (entityType !== "Product" && entityType !== "TourScene")) {
        throw new Error("Invalid entity for RENDER_TTS.");
      }
      result = await processRenderTtsJob({
        entityType,
        entityId,
        locale: options.locale || "vi",
        ttsScript: options.ttsScript || "",
        slug: options.slug || entityId,
        onProgress,
      });
    } else if (type === "CLEANUP_PREFIX") {
      const deletedCount = await deletePrefix(sourceKey);
      await onProgress(100);
      result = { deletedCount, prefix: sourceKey };
    }

    await prisma.mediaJob.update({
      where: { id: jobId },
      data: {
        status: "DONE",
        progress: 100,
        resultJson: result as Prisma.InputJsonValue,
        finishedAt: new Date(),
      },
    });

    await invalidateCatalogCache();
    console.log(`[MediaWorker] Completed ${type} (${jobId})`);
    return result;
  } catch (err) {
    const message =
      err instanceof Error ? err.message.slice(0, 2000) : "Unknown worker error";
    console.error(`[MediaWorker] Failed ${type} (${jobId}):`, message);
    await prisma.mediaJob
      .update({
        where: { id: jobId },
        data: {
          status: "FAILED",
          errorLog: message,
          finishedAt: new Date(),
        },
      })
      .catch(() => {});
    throw err;
  }
}

async function startBullMqWorker() {
  const connection = createBullMqConnection();
  const worker = new Worker<MediaJobPayload>(
    MEDIA_QUEUE_NAME,
    async (job) => executeMediaJob(job.data, job),
    {
      connection,
      concurrency: WORKER_CONCURRENCY,
      lockDuration: 240_000,
    }
  );

  worker.on("ready", () => {
    console.log(
      `[MediaWorker] BullMQ Worker ready (concurrency=${WORKER_CONCURRENCY}, storage=${getActiveStorageDriver()})`
    );
  });
  worker.on("failed", (job, err) => {
    console.error(`[MediaWorker] BullMQ job ${job?.id} failed:`, err.message);
  });

  const shutdown = async () => {
    console.log("[MediaWorker] Shutting down gracefully...");
    await worker.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

/**
 * Fallback atomic Postgres queue poller using FOR UPDATE SKIP LOCKED
 * when REDIS_URL is not configured in local development.
 */
async function startPostgresFallbackPoller() {
  console.log(
    `[MediaWorker] REDIS_URL unset — running PostgreSQL SKIP LOCKED poller (storage=${getActiveStorageDriver()})`
  );
  while (true) {
    try {
      const claimed = await prisma.$queryRaw<
        { id: string }[]
      >`SELECT id FROM "MediaJob" WHERE status = 'QUEUED' ORDER BY "createdAt" ASC FOR UPDATE SKIP LOCKED LIMIT 1`;

      if (claimed.length === 0) {
        await new Promise((r) => setTimeout(r, 4000));
        continue;
      }

      const jobRow = await prisma.mediaJob.findUnique({
        where: { id: claimed[0].id },
      });
      if (!jobRow) continue;

      await executeMediaJob({
        jobId: jobRow.id,
        type: jobRow.type,
        entityType: jobRow.entityType as MediaJobPayload["entityType"],
        entityId: jobRow.entityId,
        sourceKey: jobRow.sourceKey,
        options: (jobRow.options ?? {}) as MediaJobPayload["options"],
      }).catch(() => {});
    } catch (err) {
      console.error("[MediaWorker] Poller error:", err);
      await new Promise((r) => setTimeout(r, 6000));
    }
  }
}

async function main() {
  if (process.env.REDIS_URL?.trim()) {
    await startBullMqWorker();
  } else {
    await startPostgresFallbackPoller();
  }
}

main().catch((err) => {
  console.error("[MediaWorker] Fatal:", err);
  process.exit(1);
});
