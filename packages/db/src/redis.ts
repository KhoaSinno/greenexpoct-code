import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redisClient?: Redis;
};

export function isRedisConfigured(): boolean {
  return Boolean(process.env.REDIS_URL?.trim());
}

export function getRedis(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  if (!globalForRedis.redisClient) {
    globalForRedis.redisClient = new Redis(url, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: false,
      retryStrategy: (times) => Math.min(times * 200, 3000),
    });
    globalForRedis.redisClient.on("error", (err) => {
      console.error("[Redis Error]:", err.message);
    });
  }
  return globalForRedis.redisClient;
}

/**
 * High-traffic anti-stampede (singleflight) cache for QR scan spikes.
 * Always enforces a strict TTL (safe with Redis `maxmemory-policy noeviction`).
 */
export async function getCachedWithLock<T>(params: {
  key: string;
  ttlSeconds: number;
  fetcher: () => Promise<T>;
}): Promise<T> {
  const redis = getRedis();
  if (!redis) {
    return params.fetcher();
  }

  try {
    const cached = await redis.get(params.key);
    if (cached) {
      return JSON.parse(cached) as T;
    }

    const lockKey = `lock:${params.key}`;
    const acquired = await redis.set(lockKey, "1", "EX", 10, "NX");

    if (!acquired) {
      // Another replica is populating the cache; wait briefly and retry once
      await new Promise((r) => setTimeout(r, 120));
      const retried = await redis.get(params.key);
      if (retried) {
        return JSON.parse(retried) as T;
      }
    }

    const fresh = await params.fetcher();
    await redis
      .set(params.key, JSON.stringify(fresh), "EX", params.ttlSeconds)
      .catch(() => {});
    if (acquired) {
      await redis.del(lockKey).catch(() => {});
    }
    return fresh;
  } catch {
    return params.fetcher();
  }
}

export async function invalidateCatalogCache(): Promise<void> {
  const redis = getRedis();
  if (!redis) return;

  try {
    const [catalogKeys, newsKeys] = await Promise.all([
      redis.keys("ctge:catalog:*"),
      redis.keys("ctge:news:*"),
    ]);
    const keys = [...catalogKeys, ...newsKeys];
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Buffered Redis view counter for high-traffic viral news articles.
 * Never blocks SSR and avoids PostgreSQL write storms on QR spikes.
 */
export async function incrementNewsViewCount(articleId: string): Promise<void> {
  const redis = getRedis();
  if (!redis || !articleId) return;
  try {
    const key = `ctge:views:news:${articleId}`;
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, 60 * 60 * 24 * 30);
    }
  } catch {
    // Non-fatal
  }
}

export async function getBufferedNewsViews(articleId: string): Promise<number> {
  const redis = getRedis();
  if (!redis || !articleId) return 0;
  try {
    const raw = await redis.get(`ctge:views:news:${articleId}`);
    return raw ? Number.parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

/**
 * Instant RBAC session revocation via Redis tokenVersion mirror.
 */
export async function setAdminTokenVersion(
  adminId: string,
  version: number,
  isActive: boolean
): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  await redis
    .set(
      `ctge:auth:ver:${adminId}`,
      JSON.stringify({ version, isActive }),
      "EX",
      60 * 60 * 24 * 8
    )
    .catch(() => {});
}

export async function getAdminTokenVersion(
  adminId: string
): Promise<{ version: number; isActive: boolean } | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get(`ctge:auth:ver:${adminId}`);
    if (!raw) return null;
    return JSON.parse(raw) as { version: number; isActive: boolean };
  } catch {
    return null;
  }
}

/**
 * Distributed sliding-window rate limiter backed by Redis (falls back to allow if Redis unavailable).
 */
export async function checkDistributedRateLimit(params: {
  bucket: string;
  identifier: string;
  maxRequests: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const redis = getRedis();
  if (!redis) {
    return {
      allowed: true,
      remaining: params.maxRequests,
      retryAfterSeconds: 0,
    };
  }

  const key = `ctge:rl:${params.bucket}:${params.identifier}`;
  try {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, params.windowSeconds);
    }
    const ttl = await redis.ttl(key);
    if (count > params.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(ttl, 1),
      };
    }
    return {
      allowed: true,
      remaining: Math.max(params.maxRequests - count, 0),
      retryAfterSeconds: 0,
    };
  } catch {
    return {
      allowed: true,
      remaining: params.maxRequests,
      retryAfterSeconds: 0,
    };
  }
}
