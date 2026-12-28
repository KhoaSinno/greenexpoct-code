import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redisClient?: Redis;
  l1Cache?: Map<string, { value: unknown; expiresAt: number }>;
};

const MAX_L1_ENTRIES = 64;
const DEFAULT_L1_TTL_MS = 15_000; // 15s per-replica micro-cache

function getL1Cache(): Map<string, { value: unknown; expiresAt: number }> {
  if (!globalForRedis.l1Cache) {
    globalForRedis.l1Cache = new Map();
  }
  return globalForRedis.l1Cache;
}

export function clearLocalL1Cache(prefix?: string): void {
  const store = getL1Cache();
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

function readL1<T>(key: string): T | undefined {
  const store = getL1Cache();
  const hit = store.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return hit.value as T;
}

function writeL1<T>(key: string, value: T, ttlMs: number = DEFAULT_L1_TTL_MS): void {
  const store = getL1Cache();
  if (store.size >= MAX_L1_ENTRIES && !store.has(key)) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) {
      store.delete(oldestKey);
    }
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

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
 * Two-tier high-traffic anti-stampede (L1 in-memory 15s + L2 Redis singleflight) cache.
 * Always enforces a strict TTL (safe with Redis `maxmemory-policy noeviction`).
 */
export async function getCachedWithLock<T>(params: {
  key: string;
  ttlSeconds: number;
  l1TtlSeconds?: number;
  fetcher: () => Promise<T>;
}): Promise<T> {
  const l1TtlMs = (params.l1TtlSeconds ?? 15) * 1000;
  const l1Hit = readL1<T>(params.key);
  if (l1Hit !== undefined) {
    return l1Hit;
  }

  const redis = getRedis();
  if (!redis) {
    const fresh = await params.fetcher();
    writeL1(params.key, fresh, l1TtlMs);
    return fresh;
  }

  try {
    const cached = await redis.get(params.key);
    if (cached) {
      const parsed = JSON.parse(cached) as T;
      writeL1(params.key, parsed, l1TtlMs);
      return parsed;
    }

    const lockKey = `lock:${params.key}`;
    const acquired = await redis.set(lockKey, "1", "EX", 10, "NX");

    if (!acquired) {
      // Another replica is populating the cache; wait briefly and retry up to 3 times
      for (let attempt = 0; attempt < 3; attempt++) {
        await new Promise((r) => setTimeout(r, 80));
        const retried = await redis.get(params.key);
        if (retried) {
          const parsed = JSON.parse(retried) as T;
          writeL1(params.key, parsed, l1TtlMs);
          return parsed;
        }
      }
    }

    const fresh = await params.fetcher();
    writeL1(params.key, fresh, l1TtlMs);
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
  clearLocalL1Cache("ctge:");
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
