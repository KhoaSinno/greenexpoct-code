import { NextResponse } from "next/server";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";
import { getRedis, isRedisConfigured } from "@greenexpo/db/redis";
import { getActiveStorageDriver } from "@greenexpo/storage";

let cachedHealth: {
  payload: {
    ok: boolean;
    service: string;
    db: string;
    redis: string;
    storage: string;
  };
  expiresAt: number;
} | null = null;

export async function GET() {
  const now = Date.now();
  if (cachedHealth && now < cachedHealth.expiresAt) {
    return NextResponse.json(cachedHealth.payload, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  let dbStatus = "unconfigured";
  if (isDatabaseConfigured()) {
    try {
      await prismaReadOnly.$queryRaw`SELECT 1`;
      dbStatus = "ok";
    } catch {
      dbStatus = "error";
    }
  }

  let redisStatus = "unconfigured";
  if (isRedisConfigured()) {
    try {
      const pong = await getRedis()?.ping();
      redisStatus = pong === "PONG" ? "ok" : "error";
    } catch {
      redisStatus = "error";
    }
  }

  const payload = {
    ok: dbStatus !== "error" && redisStatus !== "error",
    service: "web",
    db: dbStatus,
    redis: redisStatus,
    storage: getActiveStorageDriver(),
  };

  cachedHealth = { payload, expiresAt: now + 3000 };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
