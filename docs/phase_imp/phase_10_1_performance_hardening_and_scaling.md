# Phase 10.1: Performance Hardening, Two-Tier Caching, Payload Slimming & Multi-Replica Scaling

> **Status:** Planned (Actionable Optimization Spec — Based on Phase 10 Run #1 Baseline)
> **Scope:** `packages/db/src/redis.ts`, `apps/web` (RSC payload slimming, L1+L2 caching, OG/XML headers, `/api/internal/revalidate`), Dokploy VPS (`149.56.44.22`, `4 vCPU / 8 GB RAM`)
> **Target Outcomes (Run #2 vs Run #1 Baseline):**
> - **Throughput (RPS):** `25.4 req/s` → **`≥ 75–120 req/s`** (3–5× increase on the same VPS)
> - **Load 100 VU (`p95`):** `2.09 s` → **`< 750 ms`** (or `< 350 ms` with Cloudflare Edge)
> - **Spike 300 VU (`p95`):** `12.63 s` → **`< 1.8 s`** with **`0%` errors**
> - **Homepage (`/`) Raw HTML Size:** `162 KB` → **`< 65 KB`** (cuts SSR serialization, gzip CPU, and mobile download time)

---

## 1. Root Causes Confirmed by Run #1 Baseline

Phase 10 Run #1 (`6,750` total requests, `0%` errors) empirically proved 3 concrete bottlenecks:

1. **Single-Threaded Node.js Ceiling (~25 RPS):** `canthogreenexpo-fe` runs as **1 container (1 single-threaded Node.js event loop)** on a `4 vCPU` VPS. At 300 VUs, 1 vCPU core saturates at 100% while 3 cores remain idle, queuing even `/api/health` up to `11.86 s` (`p95`).
2. **Repeated Redis `GET` + `JSON.parse` on Every Request:** Even with Redis caching (`300s` TTL), every SSR hit performs a network hop to Redis and parses large JSON arrays (`products`, `tourScenes`, `newsPortal`) on the Node.js main thread.
3. **Oversized Homepage (`/`) RSC Payload (`162 KB` raw HTML):** `apps/web/src/app/page.tsx` passes full `ProductItem[]` (including rich HTML `story`, `traceabilitySteps`, `ttsScript`, `producer`, `moq`, `certification`) and full `TourScene[]` (including rich HTML `intro`, `storyBlocks`, `hotspotSteps`) into Client Components (`ProductsSection`, `Tour360Section`), bloating `__next_f` RSC hydration data on every page view.
4. **Missing HTTP Cache Headers on CPU-Heavy Routes:** `/api/og` (Satori/Resvg PNG renderer) and XML feeds (`/sitemap.xml`, `/news-sitemap.xml`, `/tin-tuc/rss.xml`) lack aggressive `Cache-Control` (`s-maxage` + `stale-while-revalidate`).

### Target Hardened Architecture

```mermaid
flowchart TB
    Visitors["Exhibition Visitors (300 - 5,000+ Concurrent QR Scans)"]
    CF["Optional: Cloudflare Proxy (Orange Cloud)<br/>Eliminates 255ms VN <-> Canada RTT"]
    TR["Dokploy Traefik Load Balancer<br/>Round-Robin + Gzip/Brotli"]

    subgraph FECluster["apps/web Multi-Replica Pool (3 Replicas = 3 vCPU Cores)"]
        FE1["fe-1 (Node.js)<br/>L1 Memory Cache (15s)"]
        FE2["fe-2 (Node.js)<br/>L1 Memory Cache (15s)"]
        FE3["fe-3 (Node.js)<br/>L1 Memory Cache (15s)"]
    end

    RD["Redis 7 (L2 Shared Cache, 1800s TTL)<br/>Anti-Stampede Singleflight Lock + Buffered Views"]
    PG["PostgreSQL 16 (RO Pool: connection_limit=10/replica)"]

    Visitors --> CF --> TR
    TR --> FE1 & FE2 & FE3
    FE1 & FE2 & FE3 -. "L1 Miss (1x / 15s)" .-> RD
    RD -. "L2 Miss (1x / 30m or Publish)" .-> PG
```

---

## 2. Exact Directory & File Map (Code Changes)

| Action | File Path | Single Responsibility |
| :--- | :--- | :--- |
| **Edit** | `packages/db/src/redis.ts` | Add bounded **L1 in-process micro-cache** (`15s` TTL, max 64 entries) inside `getCachedWithLock()`, export `clearLocalL1Cache()`, and upgrade stampede wait loop (`3 × 80ms` retries) so concurrent requests share 1 single DB/Redis fetch. |
| **Edit** | `apps/web/src/lib/catalog.ts` | Raise `CATALOG_TTL_SECONDS` from `300` → `1800` (30 min — safely invalidated on publish), and export lightweight mappers `toHomepageProductCards()` and `toHomepageTourCards()` stripping detail-only heavy fields (`story`, `traceabilitySteps`, `ttsScript`, `intro`, `storyBlocks`, `hotspotSteps`). |
| **Edit** | `apps/web/src/lib/news.ts` | Raise `NEWS_TTL_SECONDS` from `300` → `1800` (30 min — safely invalidated on publish). |
| **Edit** | `apps/web/src/app/api/internal/revalidate/route.ts` | Call `clearLocalL1Cache()` alongside `revalidatePath()` so Admin CMS edits reflect immediately across L1 + Next.js cache. |
| **Edit** | `apps/web/src/app/page.tsx` | Pass slimmed `ProductItem[]` / `TourScene[]` (stripped of heavy detail-page HTML fields) to `<ProductsSection />` and `<Tour360Section />` to slash `/` HTML size by 40–60%. |
| **Edit** | `apps/web/src/app/api/og/route.tsx` | Add `headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" }` to `ImageResponse` so social bots & CDNs never trigger repeated PNG renders. |
| **Edit** | `apps/web/src/app/api/health/route.ts` | Cache the `SELECT 1` + Redis `PING` probe result in memory for `3s` so health checks stay sub-millisecond on server even under heavy traffic. |
| **Edit** | `apps/web/src/app/news-sitemap.xml/route.ts` & `apps/web/src/app/tin-tuc/rss.xml/route.ts` | Ensure `Cache-Control: public, max-age=300, s-maxage=600, stale-while-revalidate=3600` is set on both XML feeds. |

---

## 3. Detailed Engineering Specifications

### 3.1 Two-Tier L1 (In-Memory) + L2 (Redis) Singleflight Cache (`packages/db/src/redis.ts`)
- **L1 Cache Rules:**
  - `Map<string, { value: unknown; expiresAt: number }>` with `MAX_L1_ENTRIES = 64` (evict oldest key if full — prevents unbounded RAM growth).
  - Default `l1TtlSeconds = 15` (short enough that even if multiple `fe` replicas exist and only 1 receives `/api/internal/revalidate`, every other replica self-refreshes from Redis within `≤ 15 seconds` after an Admin publish!).
  - Zero `JSON.parse()` cost on L1 hits — returns the parsed JS object reference directly (treat returned objects as read-only).
- **L2 Stampede Lock Upgrade:**
  - When `lockKey` is held by another worker, retry `redis.get(key)` up to **3 times (`80ms` apart)** before falling back to `fetcher()`.

### 3.2 Homepage Payload Slimming (`apps/web/src/lib/catalog.ts` & `apps/web/src/app/page.tsx`)
Fields **kept** on Homepage cards (`ProductsSection` + quick `ModelViewerModal`):
- `slug`, `name`, `category`, `categoryLabel`, `categoryColor`, `origin`, `verified`, `verifiedLabel`, `image`, `summary`, `glb`, `glbMobile`, `usdz`, `glbInfo`, `ttsAudioUrl` (only URL, not full script).
Fields **stripped** on Homepage (replaced with `""` / `[]` — still loaded in full on `/san-pham/[slug]`):
- `story` (large rich HTML with embedded images/videos), `traceabilitySteps`, `ttsScript`, `producer`, `moq`, `certification`, `traceabilityCode`.

Fields **kept** on Homepage `Tour360Section`:
- `id`, `title`, `tagline`, `location`, `district`, `badge`, `duration`, `thumbnail`, `iframeUrl`, `audioGuideUrl`, `highlights`.
Fields **stripped** on Homepage (loaded in full on `/trai-nghiem-360/[id]`):
- `intro` (large rich HTML), `storyBlocks`, `hotspotSteps`, `metrics`.

---

## 4. Dokploy Production Configuration Guide (Step-by-Step)

Apply these settings on **Dokploy (`canthogreenexpo-fe`)** after code deployment to unlock all available VPS CPU cores:

### Step 1 — Scale `canthogreenexpo-fe` to `3 Replicas`
1. Open **Dokploy Dashboard** → Project **CanThoGreenExpo** → click **`fe`** (`canthogreenexpo-fe`).
2. Go to tab **Advanced** → section **Resources** (or **Swarm / Replicas**):
   - **Replicas:** change `1` → **`3`**
   - **Memory Limit:** `1024` MB (`1 GB` per replica = `3 GB` max across 3 replicas, leaving `5 GB` free for Postgres, Redis, `admin-api`, and `media-worker`)
   - **CPU Limit:** leave empty (or `1.5` per replica) so Traefik distributes requests across all 4 VPS vCPU cores.
3. Click **Save**.

### Step 2 — Tune Postgres Connection Pool in `fe` Environment Variables
1. Stay on **`fe`** → go to tab **Environment**.
2. Check your `DATABASE_URL`. Append `?connection_limit=10&pool_timeout=10` (or `&connection_limit=10&pool_timeout=10` if query params already exist):
   ```env
   DATABASE_URL=postgresql://ctge_admin:<PASSWORD>@canthogreenexpo-postgres-cl4pzb:5432/cantho_green_expo?connection_limit=10&pool_timeout=10
   ```
   *(3 replicas × 10 connections = 30 max connections, safely under PostgreSQL's default 100 limit.)*
3. Click **Save** → click **Deploy** (or **Reload**) so Dokploy spins up all 3 healthy replicas behind Traefik.

### Step 3 — (Optional, Highly Recommended Before Opening Ceremony) Cloudflare Edge Proxy
Because VPS `149.56.44.22` is hosted in North America (OVH Canada), every visitor in Vietnam currently pays `~255 ms` physical network RTT per request. Putting **Cloudflare Free** in front of `canthogreenexpo.com` (via Mắt Bão nameservers) drops Vietnam RTT to **`~20–35 ms`** and lets the platform absorb **5,000+ simultaneous QR scans**:
1. Add `canthogreenexpo.com` to Cloudflare (Free plan) and switch nameservers on **Mắt Bão** (ask team lead).
2. Enable **Orange Cloud (Proxied)** on `@` (`canthogreenexpo.com`) — keep `admin.canthogreenexpo.com` as **DNS Only (Gray Cloud)** or Proxied with Cache Bypass so Admin uploads (`≤ 250 MB` 3D files) are never limited by Cloudflare's 100 MB free upload cap.
3. Set SSL/TLS mode to **Full (Strict)** (Dokploy already has valid Let's Encrypt certificates).

---

## 5. Verification & Run #2 Benchmark Comparison Checklist

1. `pnpm --filter @greenexpo/web typecheck` passes with 0 errors.
2. `pnpm --filter @greenexpo/web build` succeeds cleanly.
3. Verify Homepage `/` raw HTML byte size dropped from `162 KB` → `< 70 KB`.
4. Verify `/api/og` returns `Cache-Control: public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400`.
5. After deploying & scaling `fe` to 3 replicas on Dokploy, re-run Grafana k6 **Run #2**:
   ```powershell
   .\tests\load\run-k6.ps1 -Stage smoke
   .\tests\load\run-k6.ps1 -Stage load
   .\tests\load\run-k6.ps1 -Stage spike
   ```
6. Record **Run #2** side-by-side against **Run #1 Baseline** in `docs/phase_imp/phase_10_load_testing_k6_and_resilience_hardening.md` Section 7.
