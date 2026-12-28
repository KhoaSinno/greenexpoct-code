# Phase 10: Load Testing (Grafana k6), Bottleneck Profiling & Server Resilience Hardening

> **Status:** Planned (Specification & Execution Playbook)
> **Scope:** `tests/load/` (Grafana k6 suite — executed via Docker), `apps/web` (SSR & HTTP cache hardening), `packages/db/src/redis.ts` (anti-stampede & connection tuning), Dokploy VPS (`149.56.44.22`, `4 vCPU / 8 GB RAM`)
> **Target Outcomes:** Empirically validate how **CANTHO GREEN EXPO 2027** (`https://canthogreenexpo.com`) performs under real exhibition concurrency — including opening-ceremony QR-code scan spikes (100 → 300 → 500+ concurrent visitors) — identify exact saturation bottlenecks, and apply targeted hardening so the production server stays fast (`p95 < 800ms`) and error-free (`< 0.5%` failed requests).

---

## 1. Module Goal & Architecture Diagram

### Why Phase 10 Exists
Phases 1–9 established a 3-runtime production architecture (`web`, `admin-api`, `media-worker`) backed by PostgreSQL 16, Redis 7 (`getCachedWithLock` singleflight cache + buffered news views), and Cloudflare R2 CDN. However, **untested resilience is only a theory**:
1. **Single-Threaded Node.js SSR Ceiling:** `apps/web` runs inside one Node.js process (`server.js`). Under sudden QR-code scan bursts (e.g., 250–300 visitors opening `/san-pham/[slug]` or `/` within 10 seconds during an opening ceremony), a single event loop can saturate 1 vCPU core even while 3 other VPS cores sit idle.
2. **Dynamic Route Overhead:** Public routes (`/`, `/san-pham/[slug]`, `/trai-nghiem-360/[id]`, `/tin-tuc`, `/tin-tuc/[slug]`) are marked dynamic (`ƒ`) because they read the `ctge_locale` cookie. Without measured benchmarks, we do not know exact RPS, `p95`/`p99` latency, or memory growth under sustained load.
3. **Cache Stampede & Feed Safety:** Cold-cache expiry, heavy `/api/og` PNG generation, and XML feeds (`/sitemap.xml`, `/news-sitemap.xml`, `/tin-tuc/rss.xml`) must be verified against thundering-herd behavior.
4. **Rate-Limit & Security Boundary Verification:** Load tests must **never** lock out legitimate operators or trigger false positives on protected endpoints (`/api/admin/auth/login`, `/api/tts`), while still confirming that public read paths scale cleanly.

### Load Testing & Observability Architecture

```mermaid
flowchart LR
    subgraph Runner["Local Test Runner (Windows + Docker)"]
        K6["Grafana k6 Container<br/>grafana/k6:latest"]
        S1["smoke.js (5-10 VU)"]
        S2["load.js (50-100 VU)"]
        S3["spike.js (20 -> 300 VU)"]
        S4["stress.js (100 -> 500 VU)"]
        K6 --- S1 & S2 & S3 & S4
    end

    subgraph PublicTraffic["Simulated Exhibition Visitor Mix"]
        T1["35% Homepage (/)<br/>VI & EN cookies"]
        T2["30% QR Scan -> 3D Product<br/>/san-pham/[slug]"]
        T3["15% Tour 360°<br/>/trai-nghiem-360/[id]"]
        T4["15% Newsroom & Articles<br/>/tin-tuc & /tin-tuc/[slug]"]
        T5["5% Health & Feeds<br/>/api/health, /sitemap.xml"]
    end

    subgraph ProdVPS["Dokploy VPS (4 vCPU / 8 GB RAM)"]
        TR["Traefik Reverse Proxy<br/>TLS + HTTP/2"]
        FE["apps/web (Next.js SSR)<br/>Port 3000"]
        RD["Redis 7 (Cache + Lock)"]
        PG["PostgreSQL 16 (RO Pool)"]
        MON["Live Telemetry<br/>docker stats + Dokploy Logs"]
    end

    K6 --> PublicTraffic --> TR --> FE
    FE --> RD
    FE -. "Cache Miss Only" .-> PG
    MON -. "Observe CPU / RAM / Net" .-> FE & RD & PG
```

---

## 2. Exact Directory & File Map

All k6 scripts live in a dedicated `tests/load/` directory at the monorepo root (never bundled into Docker production images).

| Action | File Path | Single Responsibility |
| :--- | :--- | :--- |
| **Create** | `tests/load/lib/config.js` | Shared target `BASE_URL`, real published slugs (products, 360° tours, news articles), bilingual `Cookie` headers (`ctge_locale=vi` / `ctge_locale=en`), and reusable SLA thresholds. |
| **Create** | `tests/load/lib/flows.js` | Weighted realistic visitor journeys (`visitHomepage`, `scanQrProduct`, `openTour360`, `browseNewsroom`, `readNewsArticle`, `checkHealthAndFeeds`) with `check()` assertions (`status === 200`, non-empty HTML, zero error markers). |
| **Create** | `tests/load/01-smoke.js` | **Stage 1 (Smoke):** 5–10 VUs for 30s. Validates every route returns `200 OK` and baseline TTFB before heavier runs. |
| **Create** | `tests/load/02-load.js` | **Stage 2 (Normal Exhibition Load):** Ramp 0 → 50 → 100 VUs over 2m 30s. Verifies steady-state Redis cache performance and sustained latency. |
| **Create** | `tests/load/03-spike.js` | **Stage 3 (Opening Ceremony QR Spike):** Baseline 20 VUs → sudden jump to 300 VUs in 15s → hold 45s → recover to 20 VUs. Tests anti-stampede resilience and recovery speed. |
| **Create** | `tests/load/04-stress.js` | **Stage 4 (Breaking-Point Stress):** Stepwise 100 → 200 → 350 → 500 VUs to find the exact ceiling of the `4 vCPU / 8 GB RAM` VPS. |
| **Create** | `tests/load/run-k6.ps1` | One-command Windows PowerShell helper to run any stage via `docker run --rm -i grafana/k6` and save JSON/summary reports into `tests/load/results/` (gitignored). |
| **Edit** | `.gitignore` | Ignore `tests/load/results/*.json` and `tests/load/results/*.txt` so raw benchmark dumps are not committed. |
| **Conditional Edit** | `apps/web/next.config.ts` / `apps/web/src/app/...` | Applied **only after Stage 2/3 findings** (Section 6 Hardening Playbook): HTTP `Cache-Control` tuning, `/api/og` caching, Traefik compression, or Dokploy `fe` replica scaling. |

---

## 3. Visitor Traffic Model & SLA Thresholds

### 3.1 Weighted Exhibition Traffic Mix
Designed to mirror actual international exhibition usage (domestic + diplomatic guests scanning QR codes on mobile & desktop):

| Journey | Share | Target URL(s) | Locale Split | Notes |
| :--- | :---: | :--- | :---: | :--- |
| **Homepage Explore** | 35% | `/` | 70% `vi` / 30% `en` | Full SSR landing + featured products + tours + news |
| **QR Scan → 3D Product** | 30% | `/san-pham/[slug]` | 65% `vi` / 35% `en` | Simulates booth QR scans; HTML SSR only (3D `.glb` served by R2 CDN) |
| **360° Virtual Tour** | 15% | `/trai-nghiem-360/[id]` | 70% `vi` / 30% `en` | Tour detail shell (panoramic tiles served by R2 CDN) |
| **Newsroom & Article** | 15% | `/tin-tuc`, `/tin-tuc/[slug]` | 75% `vi` / 25% `en` | Tests Redis-buffered `viewCount` + news portal aggregation |
| **Health & Discovery** | 5% | `/api/health`, `/sitemap.xml`, `/news-sitemap.xml` | — | Confirms health probes stay fast under load |

### 3.2 Strict Safety Guardrails (Endpoints Excluded from Load)
- **NEVER target `/api/admin/**`** (especially `/api/admin/auth/login`, which enforces a 5-attempt/15-min Redis IP lockout).
- **NEVER target `/api/tts`** (rate-limited + outbound audio synthesis).
- **Do NOT hammer `/api/og` at 300 VU** without CDN/edge caching (PNG rendering via Satori/Resvg is CPU-intensive; test `/api/og` separately at low concurrency `5–10 VU` to measure render time).
- **Include realistic `sleep(1..3)` think-time** between requests per VU so 100 VUs accurately represent ~100 concurrent human visitors (not a synthetic DDoS flood of 10,000 RPS from 100 tight loops).

### 3.3 Pass / Fail SLA Thresholds

| Metric | Stage 1 (Smoke) | Stage 2 (Load 100 VU) | Stage 3 (Spike 300 VU) |
| :--- | :---: | :---: | :---: |
| **`http_req_failed` (Error Rate)** | `== 0%` | `< 0.5%` | `< 1.0%` |
| **`http_req_duration` p50 (Median)** | `< 250 ms` | `< 350 ms` | `< 600 ms` |
| **`http_req_duration` p95** | `< 600 ms` | `< 800 ms` | `< 1,500 ms` |
| **`http_req_duration` p99** | `< 1,000 ms` | `< 1,500 ms` | `< 2,500 ms` |
| **Checks Passed (`200 OK` + valid HTML)** | `100%` | `> 99.5%` | `> 99.0%` |
| **VPS `fe` Container RAM** | Stable | `< 1.5 GB` | `< 2.5 GB` (no OOM kill) |

---

## 4. Step-by-Step Execution Playbook (Fresher-Ready)

### Step 1 — Pre-Flight Verification
1. Confirm Docker Desktop is running on Windows:
   ```powershell
   docker info --format "{{.ServerVersion}}"
   ```
2. Pull the official Grafana k6 image once:
   ```powershell
   docker pull grafana/k6:latest
   ```
3. (Recommended) Open a separate terminal SSH'd into the Dokploy VPS (`149.56.44.22`) to watch live container telemetry during each stage:
   ```bash
   docker stats --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}"
   ```

### Step 2 — Run Stage 1: Smoke Test (5–10 VU, 30s)
```powershell
.\tests\load\run-k6.ps1 -Stage smoke
```
- **Verify:** `checks` = `100%`, `http_req_failed` = `0.00%`, all 5 route groups return HTTP `200`.
- **Stop immediately** if any slug returns `404` or `500` — fix `tests/load/lib/config.js` slugs before proceeding.

### Step 3 — Run Stage 2: Load Test (50 → 100 VU, 2m 30s)
```powershell
.\tests\load\run-k6.ps1 -Stage load
```
- **Observe:** Watch `fe` CPU% in `docker stats`. If `fe` CPU stays `< 70%` and `p95 < 800ms`, the single-container baseline comfortably handles normal exhibition traffic.

### Step 4 — Run Stage 3: Opening Ceremony Spike Test (20 → 300 VU)
```powershell
.\tests\load\run-k6.ps1 -Stage spike
```
- **Observe:** Check whether `fe` hits `100%` (1 full vCPU core), whether Traefik queues requests cleanly or throws `502/504`, and whether latency drops back to `< 300ms` within 15 seconds after the spike ends.

### Step 5 — Run Stage 4: Stress Test (Optional — Breaking Point)
> **Warning:** Run Stage 4 only during off-peak hours (not during a live demo or client presentation).
```powershell
.\tests\load\run-k6.ps1 -Stage stress
```
- Record the exact VU count and RPS where `p95` crosses `2,000ms` or errors exceed `1%`. This number is your **documented VPS capacity ceiling**.

---

## 5. Bottleneck Diagnosis Matrix & Hardening Playbook

After collecting k6 metrics + `docker stats`, apply **only** the hardening actions matching the observed bottleneck:

| Observed Symptom in k6 / `docker stats` | Root Cause | Concrete Fix |
| :--- | :--- | :--- |
| **`fe` container pinned at `100% CPU`** while VPS still has 3 idle cores (`total CPU ~25%`) | Node.js is single-threaded; 1 replica uses at most 1 vCPU core | Scale `canthogreenexpo-fe` to **2–3 replicas** in Dokploy (Traefik auto load-balances; Redis cache is already shared) |
| **High TTFB on repeat visits to same URL** even with Redis cache | Next.js re-renders React SSR HTML on every request | Put **Cloudflare Proxy (Orange Cloud)** in front of `canthogreenexpo.com` with Cache Rules (cache HTML by `ctge_locale` cookie or `stale-while-revalidate`) — offloads 80–95% of traffic before it ever hits the VPS |
| **Latency spike every 5 minutes** (`CATALOG_TTL_SECONDS = 300`) | Cache expiry stampede across replicas | Increase `CATALOG_TTL_SECONDS` / `NEWS_TTL_SECONDS` from `300s` to `1800s` (30 min) because Admin CMS already calls `invalidateCatalogCache()` + `/api/internal/revalidate` immediately on every publish |
| **Postgres CPU / connection errors (`P2024` pool timeout)** | Too many concurrent SSR misses opening DB connections | Append `?connection_limit=15&pool_timeout=10` to `DATABASE_URL` on `fe`, and extend `getCachedWithLock` wait retry loop (`3 × 100ms`) |
| **`fe` RAM climbing steadily without dropping** | Memory leak or oversized in-memory buffers | Inspect `next.config.ts` image/fetch cache limits and cap container memory with clean restart policy |
| **Slow `/api/og` under social-bot bursts** | On-the-fly PNG rendering per request | Add `Cache-Control: public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400` on `/api/og/route.tsx` |

---

## 6. Deliverables & Acceptance Criteria

Phase 10 is **DONE** when:
1. `tests/load/` contains the modular k6 suite (`lib/config.js`, `lib/flows.js`, `01-smoke.js`, `02-load.js`, `03-spike.js`, `04-stress.js`, `run-k6.ps1`).
2. **Stage 1 (Smoke)** passes with `0%` errors and `100%` checks.
3. **Stage 2 (Load — 100 VU)** passes with `http_req_failed < 0.5%` and `p95 < 800ms`.
4. **Stage 3 (Spike — 300 VU)** is executed, bottlenecks (if any) are documented and hardened, and a re-run confirms clean recovery (`< 1%` error rate).
5. A concise **Benchmark Report** (actual RPS, `p50/p95/p99`, error rate, peak VPS CPU/RAM, and recommended Dokploy replica/Cloudflare config) is appended to this document or saved as a final report artifact.

---

## 7. Benchmark History & Before/After Comparison Log

> **How to compare future runs:** Every time an optimization is deployed (e.g., slimming Homepage RSC payload, scaling `fe` replicas on Dokploy, enabling Cloudflare Edge Cache, or tuning Redis TTL), re-run `smoke`, `load`, and `spike` via `.\tests\load\run-k6.ps1` and append a new **Run #N** section below.

### Run #1 — Baseline (Before Phase 10 Hardening)
- **Date / Time:** `2026-12-28 16:46 – 16:52 (+07:00)`
- **Target:** `https://canthogreenexpo.com` (Commit `9b4d156`)
- **Infra State:** 1× `fe` container (single Node.js process), Redis 7 (`300s` TTL), Postgres 16 RO, VPS `4 vCPU / 8 GB RAM` (OVH North America — baseline network RTT from Vietnam ≈ `255 ms`), no Cloudflare HTML edge cache.
- **k6 Engine:** `grafana/k6 v2.4.0` (Windows amd64)
- **Raw Summary JSONs (local):** `tests/load/results/20261228-164653_smoke_summary.json`, `20261228-164739_load_summary.json`, `20261228-165016_spike_summary.json`

#### Summary Metrics (Run #1 Baseline)

| Stage | Max VUs | Total Reqs | Throughput (RPS) | Error Rate | Checks Passed | `p50` (Median) | `p95` | `p99` | Max | Data Received |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1. Smoke** (`30s`) | 8 | 200 | `5.90/s` | **0.00%** | **100%** (360/360) | `609 ms` | `1.41 s` | `1.73 s` | `1.74 s` | `16 MB` |
| **2. Load** (`2m 20s`) | 100 | 3,333 | `23.38/s` | **0.00%** | **100%** (6,501/6,501) | `1.20 s` | `2.09 s` | `2.57 s` | `3.13 s` | `337 MB` |
| **3. Spike** (`2m 05s`) | 300 | 3,217 | `25.44/s` | **0.00%** | **100%** (6,286/6,286) | `3.95 s` | `12.63 s` | `22.36 s` | `24.40 s` | `335 MB` |

#### Per-Route Latency Breakdown (Run #1 Baseline)

| Route Group | Smoke `p50` / `p95` | Load 100 VU `p50` / `p95` | Spike 300 VU `p50` / `p95` |
| :--- | :---: | :---: | :---: |
| **Health & Feeds** (`/api/health`, sitemaps) | `269 ms` / `337 ms` | `443 ms` / `1.17 s` | `1.44 s` / `11.86 s` |
| **Homepage** (`/`) | `1.13 s` / `1.73 s` | `1.40 s` / `2.25 s` | `4.19 s` / `12.73 s` |
| **3D Product QR** (`/san-pham/[slug]`) | `558 ms` / `966 ms` | `1.08 s` / `1.99 s` | `3.88 s` / `12.34 s` |
| **Tour 360°** (`/trai-nghiem-360/[id]`) | `615 ms` / `933 ms` | `1.04 s` / `1.95 s` | `4.35 s` / `14.68 s` |
| **Newsroom** (`/tin-tuc*`) | `635 ms` / `977 ms` | `1.22 s` / `2.08 s` | `4.13 s` / `12.36 s` |

#### Root-Cause Diagnosis from Run #1
1. **Stability is excellent (`0%` errors across 6,750 requests including a 300-VU spike):** No crashes, no `502/504`, no DB pool exhaustion, clean recovery after spike.
2. **Primary Bottleneck — Single-Thread Node.js SSR Ceiling (~25 RPS):** Throughput plateaued at `23.4 → 25.4 req/s` between 100 VU and 300 VU, causing even `/api/health` to queue up to `11.86s` (`p95`) waiting on the single Node.js event loop.
3. **Secondary Bottleneck — Heavy Homepage SSR Payload (`162 KB` raw HTML) + `Cache-Control: no-store`:** Every visitor forces full React SSR + Gzip on every hit, and the `~255 ms` physical Vietnam ↔ North America RTT compounds multi-packet transfers.

#### Priority Optimization Roadmap (To Compare in Run #2)
1. **Dokploy Scale `fe` to `3` Replicas (Zero code change, instant ~3× RPS):** Uses 3 of the 4 VPS vCPUs immediately via Traefik round-robin (Redis cache is already shared).
2. **Slim Homepage (`/`) RSC Payload (`162 KB` → `< 45 KB`):** Strip unused fields (`story`, `traceabilitySteps`, `ttsScript`) from the homepage product cards props before passing to Client Components.
3. **Extend Redis Catalog/News TTL (`300s` → `1800s`) + In-Memory Micro-Cache (`10s`):** Cuts Redis JSON `parse` overhead per SSR request (Admin publish still invalidates immediately).
4. **Optional Edge CDN (Cloudflare Orange Cloud + Cache Rules):** Eliminates the `255 ms` VN ↔ Canada RTT for visitors in Vietnam/Asia (brings `p50` down to `< 120 ms` and absorbs `5,000+` concurrent QR scans).

---

### Run #2 — Post-Optimization (Phase 10.1 + Dokploy 3 Replicas)
- **Date / Time:** `2026-12-28 17:16 – 17:21 (+07:00)`
- **Target:** `https://canthogreenexpo.com` (Commit `112dc81`)
- **Infra & Code Changes Applied:**
  - Dokploy `canthogreenexpo-fe` scaled **1 → 3 replicas** (`1024 MB` RAM limit each) + `DATABASE_URL` `?connection_limit=10&pool_timeout=10`
  - Two-tier **L1 in-memory (`15s`) + L2 Redis (`1800s`)** singleflight cache in `packages/db/src/redis.ts`
  - Homepage (`/`) RSC payload slimmed (`162 KB` → `150 KB` raw)
  - `/api/health` 3s probe cache + `stale-while-revalidate` on `/api/og`, `/news-sitemap.xml`, `/tin-tuc/rss.xml`
- **Raw Summary JSONs (local):** `tests/load/results/20261228-171616_smoke_summary.json`, `20261228-171702_load_summary.json`, `20261228-171938_spike_summary.json`

#### Summary Metrics (Run #2 vs Run #1 Baseline)

| Stage | Metric | Run #1 (Baseline — 1 Replica) | Run #2 (Phase 10.1 — 3 Replicas) | Delta (Improvement) |
| :--- | :--- | :---: | :---: | :---: |
| **1. Smoke** (`8 VU`) | Error Rate / Checks | `0.00%` (360/360) | **`0.00%`** (423/423) | Maintained `100%` |
| | `p50` / `p95` | `609 ms` / `1.41 s` | **`523 ms`** / **`1.07 s`** | **`-14%`** / **`-24%`** |
| | 3D Product `p50` / `p95` | `558 ms` / `966 ms` | **`292 ms`** / **`553 ms`** | **`-48%`** / **`-43%`** |
| **2. Load** (`100 VU`) | Total Reqs / RPS | `3,333` (`23.38/s`) | **`3,812`** (**`26.72/s`**) | **`+14.3%`** |
| | Error Rate / Checks | `0.00%` (6,501/6,501) | **`0.00%`** (7,428/7,428) | Maintained `100%` |
| | `p50` / `p95` / `p99` | `1.20 s` / `2.09 s` / `2.57 s` | **`848 ms`** / **`1.13 s`** / **`1.24 s`** | **`-29%`** / **`-46%`** / **`-52%`** |
| | Worst-case `max` | `3.13 s` | **`1.36 s`** | **`-56.5%`** |
| | `/api/health` `p95` | `1.17 s` | **`371 ms`** | **`-68.3%`** |
| **3. Spike** (`300 VU`) | Total Reqs / RPS | `3,217` (`25.44/s`) | **`5,950`** (**`46.94/s`**) | **`+84.5%`** |
| | Error Rate / Checks | `0.00%` (6,286/6,286) | **`0.00%`** (11,619/11,619) | Maintained `100%` |
| | `p50` (Median) | `3.95 s` | **`1.75 s`** | **`-55.7%` (2.3× faster)** |
| | `p95` | `12.63 s` | **`3.33 s`** | **`-73.6%` (3.8× faster)** |
| | `p99` | `22.36 s` | **`4.29 s`** | **`-80.8%` (5.2× faster)** |
| | Worst-case `max` | `24.40 s` | **`7.27 s`** | **`-70.2%`** |
| | `/api/health` `p95` | `11.86 s` | **`2.19 s`** | **`-81.5%`** |

#### Key Takeaway After Run #2
- Across **9,997 live production requests** in Run #2 (including a sustained 300-VU opening-ceremony QR spike transferring `579 MB` in 2 minutes), the platform achieved **0.00% errors (`100%` checks)** and cut Spike `p99` latency by **80.8%** (`22.36 s` → `4.29 s`) while nearly doubling throughput (`25.44` → `46.94 req/s`).
- The remaining baseline latency floor (`~255 ms` per round-trip, ~`500–800 ms` total for multi-packet HTML) is now dominated by **physical network distance (Vietnam ↔ OVH North America VPS)**. Enabling **Cloudflare Free Proxy (Orange Cloud)** in front of `canthogreenexpo.com` is the final optional lever to cut Vietnam RTT from `~255 ms` down to `~25 ms` if `> 1,000` simultaneous visitors are expected at opening ceremony.


