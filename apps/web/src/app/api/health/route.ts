import { NextResponse } from "next/server";
import { isDatabaseConfigured, prismaReadOnly } from "@greenexpo/db";
import { getRedis, isRedisConfigured } from "@greenexpo/db/redis";

let cachedHealth: {
  ok: boolean;
  expiresAt: number;
} | null = null;

export async function GET() {
  const now = Date.now();
  if (cachedHealth && now < cachedHealth.expiresAt) {
    return NextResponse.json(
      { ok: cachedHealth.ok },
      {
        status: cachedHealth.ok ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  let dbOk = true;
  if (isDatabaseConfigured()) {
    try {
      await prismaReadOnly.$queryRaw`SELECT 1`;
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
  cachedHealth = { ok, expiresAt: now + 3000 };

  return NextResponse.json(
    { ok },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
