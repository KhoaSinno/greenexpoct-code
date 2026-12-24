import { NextResponse } from "next/server";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";
import { getRedis, isRedisConfigured } from "@greenexpo/db/redis";
import { getActiveStorageDriver } from "@greenexpo/storage";

export async function GET() {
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

  return NextResponse.json({
    ok: true,
    service: "web",
    db: dbStatus,
    redis: redisStatus,
    storage: getActiveStorageDriver(),
  });
}
