import { Queue } from "bullmq";
import Redis from "ioredis";

export const MEDIA_QUEUE_NAME = "ctge-media-jobs";

export interface MediaJobPayload {
  jobId: string;
  type: "CONVERT_3D" | "EXTRACT_TOUR_360" | "RENDER_TTS" | "CLEANUP_PREFIX";
  entityType: "Product" | "TourScene" | "MediaAsset";
  entityId: string | null;
  sourceKey: string;
  options: {
    autoGround?: boolean;
    losslessKtx2?: boolean;
    locale?: "vi" | "en";
    ttsScript?: string;
    slug?: string;
  };
}

export function createBullMqConnection(): Redis {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    throw new Error("REDIS_URL is required for BullMQ media queue.");
  }
  return new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
}

let cachedQueue: Queue<MediaJobPayload> | null = null;

export function getMediaQueue(): Queue<MediaJobPayload> | null {
  if (!process.env.REDIS_URL?.trim()) return null;
  if (!cachedQueue) {
    cachedQueue = new Queue<MediaJobPayload>(MEDIA_QUEUE_NAME, {
      connection: createBullMqConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 200 },
      },
    });
  }
  return cachedQueue;
}

export async function enqueueMediaJob(payload: MediaJobPayload): Promise<boolean> {
  const queue = getMediaQueue();
  if (!queue) return false;
  await queue.add(payload.type, payload, {
    jobId: payload.jobId,
  });
  return true;
}
