import { NextResponse } from "next/server";
import { isDatabaseConfigured, prisma } from "@greenexpo/db";
import { getRedis, isRedisConfigured } from "@greenexpo/db/redis";

export async function GET() {
  let dbOk = true;
  if (isDatabaseConfigured()) {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      dbOk = false;
    }
  }

  let redisOk = true;
  if (isRedisConfigured()) {
    try {
      const pong = await getRedis()?.ping();
      redisOk = pong === "PONG";
    } catch {
      redisOk = false;
    }
  }

  const ok = dbOk && redisOk;
  return NextResponse.json(
    { ok },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
