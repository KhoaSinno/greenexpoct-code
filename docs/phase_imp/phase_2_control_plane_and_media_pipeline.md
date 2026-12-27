# Phase 2 — Control Plane & Heavy Media Pipeline Module (`admin-api` + `media-worker`)

> **Module Scope:** `apps/admin-api` (`https://admin.canthogreenexpo.com`, Port `3001`) + `apps/media-worker` (Internal Docker Worker, No Exposed Port)  
> **Audience:** Junior / Fresher Full-Stack Developers & AI Agents  
> **Dependencies:** Phase 1 (`@greenexpo/contracts`, `@greenexpo/db`, `@greenexpo/storage`)

---

## 1. Module Goal & End-to-End Architecture

This module owns **all write operations, authentication, RBAC governance, and heavy 3D/360°/TTS processing**. Splitting it cleanly away from `apps/web` achieves two non-negotiable production guarantees:
1. **Zero Risk to Public Visitors:** Uploading a 500 MB 360° `.zip` or converting a 200k-triangle `.fbx` in Blender can **never** exhaust RAM or slow down `canthogreenexpo.com`.
2. **Strict Diplomatic-Grade Security:** Every admin write is protected by fail-fast JWT secrets, CSRF verification, 2-tier RBAC (`SUPER_ADMIN` vs `ADMIN`), Redis instant session revocation, distributed login rate limiting, and immutable `AuditLog` trails.

```mermaid
sequenceDiagram
    participant Browser as Admin Browser (admin.canthogreenexpo.com)
    participant AdminAPI as apps/admin-api (Port 3001)
    participant Redis as Redis 7 (Auth + RateLimit + BullMQ)
    participant PG as PostgreSQL 16
    participant R2 as Cloudflare R2 (APAC)
    participant Worker as apps/media-worker (2.5 GB RAM Cap)
    participant Web as apps/web (Port 3000)

    Note over Browser,AdminAPI: 1. Auth + RBAC + CSRF
    Browser->>AdminAPI: POST /api/admin/auth/login (email, password)
    AdminAPI->>Redis: Check Rate Limit (5 attempts / 15 min / IP)
    AdminAPI->>PG: Verify bcrypt hash + isActive
    AdminAPI->>Redis: Cache tokenVersion & isActive
    AdminAPI-->>Browser: Set-Cookie ctge_admin_session (HttpOnly, Secure, Lax)

    Note over Browser,R2: 2. Zero-RAM Direct Upload
    Browser->>AdminAPI: POST /api/admin/upload/presign (fileName, sizeBytes, purpose)
    AdminAPI-->>Browser: ContentLength-locked Presigned PUT URL (raw/...)
    Browser->>R2: Direct PUT Upload (bypasses VPS Node.js RAM)

    Note over Browser,Worker: 3. Async Lossless 3D / Streaming 360° / TTS Processing
    Browser->>AdminAPI: POST /api/admin/jobs (CONVERT_3D | EXTRACT_TOUR_360 | RENDER_TTS)
    AdminAPI->>PG: Create MediaJob (QUEUED)
    AdminAPI->>Redis: Enqueue BullMQ Job
    Worker->>Redis: Pop Job (concurrency = 1)
    Worker->>R2: Stream raw file to /tmp disk
    Worker->>Worker: Blender 4.2 + Meshopt + KTX2 UASTC OR yauzl Streaming Unzip
    Worker->>R2: Upload immutable assets to public/...
    Worker->>PG: Atomic Transaction (MediaAsset + Entity + MediaJob DONE)
    Worker->>Redis: Invalidate ctge:catalog:*

    Note over AdminAPI,Web: 4. Instant Public Cache Sync
    AdminAPI->>Web: POST /api/internal/revalidate (x-revalidate-secret)
```

---

## 2. Exact Directory & File Map

```text
apps/
├── admin-api/
│   ├── Dockerfile                            # Standalone Next.js 16 (port 3001)
│   ├── next.config.ts                        # Hardened security headers (DENY frame, nosniff, HSTS)
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── proxy.ts                          # Next.js 16 Edge/Proxy JWT gate
│       ├── lib/
│       │   └── auth.ts                       # Fail-fast JWT, verifyCsrf, requirePermission, writeAuditLog, syncPublicCache
│       └── app/
│           ├── layout.tsx & globals.css      # Self-hosted Inter Tight + JetBrains Mono, robots: noindex
│           ├── login/page.tsx                # Admin login page
│           ├── page.tsx                      # Role-aware Dashboard (SUPER_ADMIN sees /users & Audit)
│           ├── users/page.tsx                # SUPER_ADMIN-only Client ADMIN account & instant revoke UI
│           └── api/
│               ├── health/route.ts           # GET liveness (db, redis, storage)
│               └── admin/
│                   ├── auth/
│                   │   ├── login/route.ts    # POST (CSRF + Redis rate limit + bcrypt + AuditLog)
│                   │   ├── logout/route.ts   # POST (clears HttpOnly cookie)
│                   │   └── me/route.ts       # GET (returns active user & role)
│                   ├── users/
│                   │   ├── route.ts          # GET/POST (SUPER_ADMIN only)
│                   │   └── [id]/route.ts     # PATCH (suspend/reset password + Redis instant revoke)
│                   ├── audit/route.ts        # GET (SUPER_ADMIN only, latest 100 audit logs)
│                   ├── products/
│                   │   ├── route.ts          # GET/POST bilingual (vi/en) products
│                   │   └── [id]/route.ts     # GET/PUT/DELETE + syncPublicCache
│                   ├── tours/
│                   │   ├── route.ts          # GET/POST bilingual (vi/en) 360° tours
│                   │   └── [id]/route.ts     # PUT/DELETE + related products + syncPublicCache
│                   ├── upload/
│                   │   └── presign/route.ts  # POST ContentLength-locked R2 presign
│                   └── jobs/
│                       ├── route.ts          # GET/POST enqueue BullMQ MediaJob
│                       └── [id]/route.ts     # GET real-time job progress (%)
└── media-worker/
    ├── Dockerfile                            # node:22-bookworm-slim + Blender 4.2.3 LTS + @gltf-transform/cli
    ├── package.json
    ├── tsconfig.json
    ├── scripts/
    │   └── convert_3d.py                     # Headless Blender 4.2 (.fbx/.obj/.zip -> .glb + .usdz + auto-ground)
    └── src/
        ├── index.ts                          # BullMQ Worker (concurrency=1) + Postgres SKIP LOCKED fallback
        └── processors/
            ├── convert-3d.ts                 # Blender + gltf-transform (Meshopt lossless + KTX2 UASTC)
            ├── extract-tour-360.ts           # yauzl streaming unzip (Zip-Slip + Zip-Bomb + 16x concurrent R2 upload)
            └── render-tts.ts                 # Pre-rendered VI/EN MP3 narration uploaded immutable to R2
```

---

## 3. Step-by-Step Implementation Guide — Part A (`apps/admin-api`)

### Step 1: Security Core (`src/lib/auth.ts` & `src/proxy.ts`)
1. **Fail-Fast Secret (`getJwtSecretBytes`):**
   - In `NODE_ENV === "production"`, throw an Error if `!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32`. Never fall back to a hardcoded string in production.
2. **JWT Signing & Verification (`signAdminToken` / `verifyAdminToken`):**
   - Sign with `jose` (`HS256`, `aud: "ctge-admin-plane"`, TTL `12h`), embedding `{ sub: id, email, role, ver: tokenVersion }`.
   - On verification, check Redis `getAdminTokenVersion(sub)` (fallback to Postgres if cache cold). If `!isActive` or `cached.version !== payload.ver`, return `null` immediately.
3. **CSRF Defense (`verifyCsrf`):**
   - For all non-`GET`/`HEAD`/`OPTIONS` requests:
     - If `Sec-Fetch-Site` header is present, accept only `"same-origin"` or `"none"`.
     - Otherwise require `Origin` header host to match `Host` header exactly.
4. **Unified Route Guard (`requirePermission(req, permission)`):**
   - Runs `verifyCsrf(req)` → `getAdminSession()` → `hasPermission(session.role, permission)`.
   - Returns `403` on CSRF or RBAC failure, `401` on missing/revoked session.
5. **Next.js 16 Proxy (`src/proxy.ts`):**
   - Remember Next.js 16 uses `src/proxy.ts` (exporting `async function proxy(request)`), **not** `middleware.ts`.
   - Allowlists `/login`, `/api/health`, `/api/admin/auth/login`, `/api/admin/auth/logout`; redirects unauthenticated page visits to `/login?next=...` and returns `401 JSON` for unauthenticated `/api/*`.

### Step 2: RBAC User Management & Instant Revocation (`/api/admin/users/*`)
- `POST /api/admin/users`: Requires `users:manage` (`SUPER_ADMIN`). Validates with `CreateAdminUserSchema` (always sets `role: "ADMIN"`), hashes password with `bcrypt` cost `12`, records `createdById`, and writes `AuditLog`.
- `PATCH /api/admin/users/[id]`: Calls `canManageUser()` to guarantee no `SUPER_ADMIN` or self-account can be modified. When `isActive === false` or `password` is changed, atomically increments `tokenVersion` in PostgreSQL **and** calls `setAdminTokenVersion()` in Redis so active sessions terminate on the next request.

### Step 3: Bilingual CRUD, Presign & Cache Sync
- **Presign (`POST /api/admin/upload/presign`):** Enforces strict extension & size limits:
  - `.glb`/`.usdz`: max `250 MB` (`public/models/`)
  - `.fbx`/`.obj`: max `300 MB` (`raw/3d/`)
  - `.zip`: max `800 MB` (`raw/tours/` or `raw/3d/` when `purpose === "raw-3d"`)
  - `.webp`/`.avif`/`.jpg`/`.png`: max `20 MB` (`public/images/`)
  - `.mp3`: max `30 MB` (`public/audio/`)
- **Bilingual Products & Tours (`/api/admin/products/*`, `/api/admin/tours/*`):**
  - Wrap entity update + `upsert` of all `translations` (`vi`, `en`, ...) + `TourSceneProduct` link sync inside `prisma.$transaction()`.
  - After commit, call `writeAuditLog()` and `syncPublicCache(["/", "/san-pham/<slug>"])` (clears Redis `ctge:catalog:*` and triggers `POST ${PUBLIC_INTERNAL_URL}/api/internal/revalidate`).

---

## 4. Step-by-Step Implementation Guide — Part B (`apps/media-worker`)

### Step 1: Lossless 3D Pipeline (`src/processors/convert-3d.ts`)
Our quality requirement is **100% visual sharpness (no destructive mesh decimation or blurry textures)** while preventing iPhone Safari VRAM crashes:
1. Stream source file from R2 to `os.tmpdir()/ctge-3d-*` via `downloadToFile()`.
2. If source is `.fbx`, `.obj`, or `.zip`, spawn headless Blender 4.2 (`scripts/convert_3d.py`) with `--auto-ground` and a `180s` hard timeout to output `raw.glb`, `ios.usdz`, and JSON diagnostics (`CONVERT_RESULT_JSON:...`).
3. Run lossless GPU-native optimization via `gltf-transform`:
   - `gltf-transform meshopt raw.glb meshopt.glb --level high` *(preserves 100% triangles, cuts transfer size 50–70%)*.
   - `gltf-transform uastc meshopt.glb master.glb --level 2 --rdo --zstd 18` *(KTX2 UASTC keeps near-lossless 4K texture fidelity while reducing mobile GPU VRAM 4×–6×)*.
4. Stream `master.glb` and `ios.usdz` to `public/models/<slug>/v<ts>/` (`CacheControl: immutable`) via `uploadFileFromPath()`.
5. Update `MediaAsset` + `Product.glbMasterKey` + `Product.usdzKey` inside `prisma.$transaction()`. Always delete temp dir in `finally`.

### Step 2: Streaming 360° Tour Extractor (`src/processors/extract-tour-360.ts`)
Never use `AdmZip` in HTTP handlers. In the worker:
1. Stream `.zip` from R2 `raw/tours/` to worker `/tmp/ctge-tour-*/package.zip`.
2. **Pass 1 (`yauzl.open` with `lazyEntries: true`):** Read only the central directory (zero decompression RAM). Validate:
   - No Zip-Slip (`..`, leading `/`, Windows drive letters, null bytes).
   - Strict static asset whitelist (`.html`, `.xml`, `.js`, `.css`, `.json`, `.webp`, `.avif`, `.jpg`, `.png`, `.ktx2`, `.glb`, `.mp3`, `.mp4`, fonts).
   - Max `25,000` files (supports 16K multi-resolution tile pyramids) and max `1 GB` total uncompressed size.
   - Strip redundant single top-level wrapper folder and verify `index.html` exists.
3. **Pass 2 (Bounded Concurrency = 16):** Stream each entry (`max 100 MB/file`), upload to `public/tours/<slug>/v<ts>/<relPath>` with `max-age=300, must-revalidate` for `.html`/`.xml` and `max-age=31536000, immutable` for all tiles. Update job progress `%` every 200 files.
4. Commit `TourScene.tourEntryKey` + `tourStoragePrefix` and mark old prefix `ORPHAN` in `prisma.$transaction()`.

### Step 3: Pre-Rendered Bilingual TTS (`src/processors/render-tts.ts`)
- Synthesize `vi` (`vi-VN-HoaiMyNeural`) or `en` (`en-US-AriaNeural`) via `msedge-tts` (`AUDIO_24KHZ_96KBITRATE_MONO_MP3`) with XML-escaped text.
- Upload immutable MP3 to `public/audio/<folder>/<slug>-<locale>-<sha10>.mp3` and persist `ttsAudioKey` on `ProductTranslation` or `TourSceneTranslation`.

### Step 4: Worker Entrypoint (`src/index.ts`)
- If `REDIS_URL` is configured: start BullMQ `Worker` with `concurrency: 1` and `lockDuration: 240_000`.
- If `REDIS_URL` is absent (local dev without Redis): run atomic PostgreSQL poller using `FOR UPDATE SKIP LOCKED`.
- On completion: mark `MediaJob` `DONE`, call `invalidateCatalogCache()`. On failure: store truncated `errorLog` (max 2,000 chars) and mark `FAILED`.

---

## 5. Security Rules & Common Pitfalls

| Pitfall | Why It Breaks Production | Mandatory Fix |
| :--- | :--- | :--- |
| Running `admin-api` without `JWT_SECRET` | Anyone reading repo could forge tokens if fallback existed | Fail-fast throw in `getJwtSecretBytes()` when `NODE_ENV=production` |
| Serving 360° `.zip` HTML from same origin as Admin | Malicious JS inside a 360° tour could hijack Admin cookies (XSS) | Always serve 360° tours from separate R2/CDN domain (`pub-*.r2.dev` / `cdn.canthogreenexpo.com`) |
| Setting `WORKER_CONCURRENCY > 1` on 8 GB VPS | Two simultaneous Blender + KTX2 jobs exceed 2.5 GB container cap → OOM kill | Keep `WORKER_CONCURRENCY=1` and Docker `mem_limit: 2560m` |
| Forgetting `pnpm-lock.yaml` & `.npmrc` in Dockerfiles | `pnpm install` ignores build scripts or fails resolution in Docker | Always `COPY pnpm-workspace.yaml pnpm-lock.yaml .npmrc package.json tsconfig.base.json ./` |

---

## 6. Verification Checklist

```powershell
# 1. Typecheck & build both runtimes locally
pnpm --filter @greenexpo/admin-api typecheck
pnpm --filter @greenexpo/admin-api build
pnpm --filter @greenexpo/media-worker typecheck

# 2. Live production health (strict SSL)
curl.exe -s https://admin.canthogreenexpo.com/api/health
# Expected: {"ok":true,"service":"admin-api","db":"ok","redis":"ok","storage":"r2"}
```

**Acceptance Criteria:**
- [ ] `GET https://admin.canthogreenexpo.com/login` returns `200 OK` with valid Let's Encrypt SSL.
- [ ] `SUPER_ADMIN` logs in, views `/users`, creates a client `ADMIN` account, and `AuditLog` records `LOGIN_SUCCESS` and `CREATE_ADMIN_USER`.
- [ ] Client `ADMIN` receives `403 Forbidden` when requesting `GET /api/admin/users` or `GET /api/admin/audit`.
- [ ] Clicking **Suspend** (`isActive: false`) on a client `ADMIN` revokes their active session immediately on the next page reload via Redis.
- [ ] `POST /api/admin/upload/presign` returns a valid `r2` presigned `PUT` URL with `ContentLength` bound.
