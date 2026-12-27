# Phase 3 — Public Exhibition Web, Multi-Device Responsive UI & Dokploy Production Operations

> **Module Scope:** `apps/web` (`https://canthogreenexpo.com`, Port `3000`) + Root `Dockerfile` + `deploy/dokploy-stack.yml` + Cloudflare R2 & Mắt Bão DNS Production Runbook  
> **Audience:** Junior / Fresher Full-Stack Developers & DevOps Engineers  
> **Dependencies:** Phase 1 (`@greenexpo/contracts`, `@greenexpo/db`, `@greenexpo/storage`), Phase 2 (`admin-api` cache invalidation webhook & `media-worker` R2 assets).

---

## 1. Module Goal & High-Traffic Architecture

`apps/web` is the **public-facing exhibition platform** accessed by **1,000–5,000 domestic and international diplomatic visitors** scanning QR codes simultaneously on mobile phones, iPads, Samsung Galaxy Z Fold devices, and desktops.

Key architectural guarantees:
1. **Read-Only Isolation:** Contains **zero** `/admin/*` routes, **zero** `JWT_SECRET`, and **zero** R2 write credentials. Only reads PostgreSQL via `prismaReadOnly` and resolves public CDN URLs via `MEDIA_CDN_BASE_URL`.
2. **Thundering Herd Immunity:** Every catalog read passes through `React.cache()` (per-request dedup) + Redis `getCachedWithLock()` (singleflight cross-request cache, TTL `300s`), with graceful static fallback (`src/data/*`) if DB is unconfigured or restarting.
3. **Zero-Friction International Experience:** Automatically detects foreign visitors via `Accept-Language` and serves full English UI + English DB products/tours, plus a one-tap `VI | EN` switcher in the header.
4. **Leadership-Friendly Copy:** Never expose technical jargon (`GLB`, `USDZ`, `PBR`, `Edge TTS`, `CMS`, `MOQ`, `hotspot`, `MB`) or external province names on public pages.

---

## 2. Exact Directory & File Map

```text
greenexpoct-code/
├── Dockerfile                            # Root Dockerfile (builds apps/web for Dokploy FE auto-deploy)
├── deploy/
│   └── dokploy-stack.yml                 # 5-service production reference stack (4 vCPU / 8 GB RAM)
└── apps/web/
    ├── Dockerfile                        # Identical standalone Next.js 16 build (port 3000)
    ├── next.config.ts                    # Permissions-Policy (AR/gyro) + HSTS (no includeSubDomains) + nosniff
    ├── package.json
    ├── tsconfig.json
    ├── public/                           # logo_ct.webp, tour-360-1..4.webp, 8 studio WebP product posters
    └── src/
        ├── lib/
        │   ├── i18n.ts                   # getRequestLocale() reading ctge_locale cookie + Accept-Language
        │   ├── ui-copy.ts                # Complete VI/EN static UI dictionary
        │   ├── catalog.ts                # React.cache + Redis singleflight + prismaReadOnly + static fallback
        │   └── tts-generator.ts          # Runtime TTS fallback (Edge TTS + circuit breaker + Google MP3 fallback)
        ├── data/
        │   ├── products.ts               # Static fallback 8 products
        │   └── site.ts                   # Static fallback 4 360° zones & site config
        ├── components/
        │   ├── Header.tsx                # Sticky glass header + LocaleSwitcher + theme toggle + QR modal
        │   ├── LocaleSwitcher.tsx        # VI | EN pill button calling POST /api/locale + router.refresh()
        │   ├── HeroBanner.tsx            # Bilingual hero + pavilion banner + floating QR card
        │   ├── StatsStrip.tsx            # Bilingual 4-metric strip
        │   ├── Tour360Section.tsx        # Interactive 360° showcase (re-syncs activeScene on locale change)
        │   ├── ProductsSection.tsx       # Search/filter grid + quick 3D/AR modal trigger
        │   ├── ModelViewerModal.tsx      # <model-viewer> v4.0.0 (KTX2/Meshopt/WebXR/Scene Viewer/Quick Look)
        │   ├── ProductDetailView.tsx     # Full 3D/AR product detail + audio guide + traceability
        │   ├── Tour360DetailView.tsx     # Full 360° zone walkthrough + linked 3D products
        │   ├── EdgeTtsPlayer.tsx         # Audio narration player (prefers pre-rendered MP3, falls back to /api/tts)
        │   ├── QrCodeCard.tsx            # Dynamic QR generator for desktop-to-mobile AR handoff
        │   └── Footer.tsx
        └── app/
            ├── globals.css               # Design tokens + Light/Dark mode + Foldable/iPad/100dvh responsive CSS
            ├── layout.tsx                # Self-hosted @fontsource fonts (never use next/font/google)
            ├── page.tsx                  # Parallel RSC load: getPublishedProducts + getPublishedTourScenes
            ├── san-pham/[slug]/page.tsx  # Product detail SSR/ISR (locale-aware metadata & content)
            ├── trai-nghiem-360/[id]/page.tsx # 360° tour detail SSR/ISR (locale-aware metadata & content)
            └── api/
                ├── health/route.ts       # GET liveness (service: "web", db, redis, storage)
                ├── locale/route.ts       # POST sets ctge_locale cookie (vi | en)
                ├── internal/revalidate/route.ts # POST cache revalidation (guarded by x-revalidate-secret)
                └── tts/route.ts          # POST runtime TTS fallback (Redis rate-limited: 25 req/min/IP)
```

---

## 3. Step-by-Step Implementation Guide — Part A (`apps/web`)

### Step 1: Bilingual Catalog & Caching (`src/lib/catalog.ts` & `src/lib/i18n.ts`)
1. `getRequestLocale()` reads `ctge_locale` cookie and `accept-language` header via `next/headers`, delegating to `resolveLocale()` from `@greenexpo/contracts/locale`.
2. Every query function (`getPublishedProducts`, `getPublishedProductBySlug`, `getPublishedTourScenes`, `getPublishedTourSceneById`) is wrapped in:
   - `React.cache(...)` to deduplicate calls between `generateMetadata()` and the Page RSC.
   - `getCachedWithLock({ key: "ctge:catalog:...", ttlSeconds: 300, fetcher })` so spikes hit Redis in `<2ms`.
3. `pickTranslation(row.translations, locale)` selects requested `locale`, falling back to `"vi"` then first entry.
4. `resolveMediaUrl()` converts stored relative `posterKey`, `glbMasterKey`, `usdzKey`, `thumbnailKey`, `tourEntryKey`, and `ttsAudioKey` into full CDN URLs.
5. `getPublishedTourSceneById(id, locale)` queries a single record (`findFirst({ where: { slug: id, status: "PUBLISHED" } })`) instead of scanning all tours.

### Step 2: Complete VI/EN UI Switching (`src/lib/ui-copy.ts` & `LocaleSwitcher.tsx`)
- Pass `locale` from Server Components (`page.tsx`, `san-pham/[slug]/page.tsx`, `trai-nghiem-360/[id]/page.tsx`) down to `Header`, `HeroBanner`, `StatsStrip`, `Tour360Section`, and `ProductsSection`.
- `LocaleSwitcher` sends `POST /api/locale` with `{ locale: "vi" | "en" }`, sets `ctge_locale` cookie (`SameSite=Lax`, `maxAge=1 year`), and calls `router.refresh()` so all Server Components re-render in the chosen language without full page reload.
- In `Tour360Section`, include a `useEffect` syncing `activeScene` whenever `safeScenes` updates so switching languages immediately updates the active tour card's title and description.

### Step 3: Lossless 3D/AR & Multi-Device Responsive Engineering
1. **`ModelViewerModal.tsx`:** Load `https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js` lazily on first modal open (v4.0.0 supports Meshopt & KTX2 UASTC decoders out of the box).
2. **`next.config.ts` Headers:**
   - Keep `Permissions-Policy: camera=(self), microphone=(self), xr-spatial-tracking=*, gyroscope=*, accelerometer=*` for 360° iframes and mobile AR.
   - Use `Strict-Transport-Security: max-age=31536000` (omit `includeSubDomains` so newly added subdomains like `admin.` are never blocked by browser HSTS before Let's Encrypt finishes).
3. **`globals.css` Multi-Device Rules:**
   - **Mobile Dynamic Viewport:** `@supports (height: 100dvh) { .min-h-screen { min-height: 100dvh; } }` + `body { padding-bottom: env(safe-area-inset-bottom, 0px); }`.
   - **Samsung Galaxy Z Fold Cover Screen (`≤360px`):** Scale root `font-size: 14.5px` and `.gv-wrap { padding-inline: 12px; }` to prevent horizontal overflow on `344px` screens.
   - **Samsung Galaxy Z Fold Unfolded Dual-Screen (`@media (horizontal-viewport-segments: 2)`):** Define `.gv-fold-split` using `env(viewport-segment-width 0 0)` and hinge gap `calc(env(viewport-segment-left 1 0) - env(viewport-segment-right 0 0))` so 3D/360° stages sit cleanly on the left pane and text/controls on the right pane without straddling the fold.
   - **iPad & Container Queries:** Provide `.gv-adaptive-container { container-type: inline-size; }`.

---

## 4. Step-by-Step Production Deployment Runbook (Dokploy + Cloudflare R2 + Mắt Bão)

### Step 1: DNS Records (Mắt Bão Portal → `canthogreenexpo.com` → Bản ghi DNS)
| Host | Type | Value | TTL | Purpose |
| :--- | :---: | :--- | :---: | :--- |
| `@` | `A` | `149.56.44.22` | `300` | Public Exhibition (`canthogreenexpo.com`) |
| `www` | `A` | `149.56.44.22` | `300` | Public Exhibition (`www.canthogreenexpo.com`) |
| `admin` | `A` | `149.56.44.22` | `300` | Admin Control Plane (`admin.canthogreenexpo.com`) |

### Step 2: Cloudflare R2 Setup
1. **Create Bucket:** Name `cantho-green-expo`, Location `Asia-Pacific (APAC)`, Storage Class `Standard`.
2. **Public Access:** Enable **Public Development URL** (`https://pub-xxxxxxxx.r2.dev`) or bind custom domain `cdn.canthogreenexpo.com`.
3. **CORS Policy (Bucket → Settings):**
   ```json
   [
     {
       "AllowedOrigins": [
         "https://canthogreenexpo.com",
         "https://www.canthogreenexpo.com",
         "https://admin.canthogreenexpo.com",
         "http://localhost:3000",
         "http://localhost:3001"
       ],
       "AllowedMethods": ["GET", "HEAD", "PUT"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag", "Content-Length", "Content-Type"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```
4. **Object Lifecycle Rule:** Name `cleanup-raw-uploads`, Prefix `raw/`, Delete objects after `7 days`.
5. **API Token:** Create Account API Token with `Object Read & Write` scoped strictly to bucket `cantho-green-expo`. Save `Account ID`, `Access Key ID`, `Secret Access Key`.

### Step 3: Deploy 5 Services on Dokploy (`CanTho-GreenExpo / production`)
Generate two distinct 64-char hex secrets locally:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

1. **`postgres` (Database → PostgreSQL):** DB `cantho_green_expo`, User `ctge_admin`, strong alphanumeric password, image `postgres:16-alpine` (or `18`). Deploy and copy **Internal Connection URL**.
2. **`redis` (Database → Redis):** Image `redis:7-alpine`, strong password.
   - **Important:** Leave `Advanced → Command` **blank** (default `redis:7-alpine` already uses `noeviction` and preserves Dokploy's `--requirepass`). Clear `External Port (Internet)` so port `6379` is never exposed publicly. Deploy and copy **Internal Connection URL**.
3. **`fe` (Application → Git Custom `KhoaSinno/greenexpoct-code.git`, Branch `main`, Root `Dockerfile`):**
   - Domain: `canthogreenexpo.com` + `www.canthogreenexpo.com` (Port `3000`, HTTPS `Let's Encrypt`).
   - Environment:
     ```env
     NODE_ENV=production
     DATABASE_URL=<postgres-internal-url>?schema=public&connection_limit=10
     REDIS_URL=<redis-internal-url>
     REVALIDATE_SECRET=<secret-1>
     STORAGE_DRIVER=r2
     MEDIA_CDN_BASE_URL=https://pub-xxxxxxxx.r2.dev
     ```
     *(Never place `R2_ACCESS_KEY_ID` or `R2_SECRET_ACCESS_KEY` in `fe`.)*
4. **`admin-api` (Application → Git Custom, Docker File `apps/admin-api/Dockerfile`, Context `.`):**
   - Domain: `admin.canthogreenexpo.com` (Port `3001`, HTTPS `Let's Encrypt`).
   - Environment: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET=<secret-2>`, `REVALIDATE_SECRET=<secret-1>`, `PUBLIC_INTERNAL_URL=http://<fe-app-name>:3000`, `STORAGE_DRIVER=r2`, `R2_ACCOUNT_ID`, `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME=cantho-green-expo`, `MEDIA_CDN_BASE_URL`.
5. **`media-worker` (Application → Git Custom, Docker File `apps/media-worker/Dockerfile`, Context `.`):**
   - **No domain.** Set `Advanced → Resources`: Memory Limit `2560 MB`, CPU `1.5`.
   - Environment: `DATABASE_URL` (`connection_limit=5`), `REDIS_URL`, `WORKER_CONCURRENCY=1`, `STORAGE_DRIVER=r2`, `R2_*`, `MEDIA_CDN_BASE_URL`.

### Step 4: Initialize Database & Seed `SUPER_ADMIN`
Open Dokploy **Terminal** inside `media-worker`:
```bash
cd /app
pnpm db:push
SUPER_ADMIN_EMAIL="superadmin@canthogreenexpo.com" \
SUPER_ADMIN_PASSWORD="<strong-password-12+-chars>" \
pnpm db:seed
```

---

## 5. Production Pitfalls & Troubleshooting

| Symptom | Root Cause | Fix |
| :--- | :--- | :--- |
| `fe/api/health` shows `"db":"unconfigured"` after saving Env | Dokploy requires container reload after editing Environment tab | Go to `fe → General` and click **Reload** or **Deploy** |
| `admin.canthogreenexpo.com` shows `SELF_SIGNED_CERT` even though `DNS Valid` is green | Traefik requested cert before DNS propagated | In `admin-api → Domains`, toggle `HTTPS` OFF → Update → toggle `HTTPS` ON (`Let's Encrypt`) → Update; wait 30–60s |
| `redis` stays grey/stopped | Putting flags in `Advanced → Command` overwrote `redis-server` entrypoint | Clear `Command` completely, Save, and click **Deploy** |
| `fe/api/health` shows `"storage":"local"` even with `STORAGE_DRIVER=r2` | Intentional security design: `fe` has no R2 write keys, only `MEDIA_CDN_BASE_URL` for public reads | Expected behavior — `resolveMediaUrl()` still serves all assets from `MEDIA_CDN_BASE_URL` |

---

## 6. End-to-End Verification Checklist

- [ ] `GET https://canthogreenexpo.com/api/health` → `200 OK` (`db: "ok"`, `redis: "ok"`).
- [ ] `GET https://canthogreenexpo.com` with `Accept-Language: en-US` → full English UI + English DB products/tours.
- [ ] Clicking `VI | EN` toggle on Header switches entire page language immediately and persists across reloads.
- [ ] `GET https://canthogreenexpo.com/admin` → `404 Not Found`.
- [ ] `GET https://admin.canthogreenexpo.com/api/health` → `200 OK` (Strict SSL, `db: "ok"`, `redis: "ok"`, `storage: "r2"`).
- [ ] Responsive check in DevTools passes cleanly on **Galaxy Z Fold (`344px` & unfolded)**, **iPad Air/Pro**, **iPhone**, and **Desktop**.
