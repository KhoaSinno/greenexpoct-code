# Phase 1 — Core Foundation Module: Monorepo, Database, RBAC Contracts, Redis & Object Storage

> **Module Scope:** Root Monorepo (`pnpm` + `Turborepo`) + `@greenexpo/contracts` + `@greenexpo/db` + `@greenexpo/storage`  
> **Audience:** Junior / Fresher Full-Stack Developers & AI Agents  
> **Target Stack:** Node.js 22+, `pnpm 11+`, `Turborepo 2`, TypeScript 5 (strict), PostgreSQL 16/18, Prisma `6.19.3`, Redis 7, BullMQ 5, Cloudflare R2 (AWS SDK v3).

---

## 1. Module Goal & Architectural Decisions (Why This Module Exists)

Before building any UI or API, the system needs a **rock-solid shared foundation** that guarantees:
1. **Single Source of Truth:** One Git repository (`greenexpoct-code`) builds **3 completely isolated Docker runtimes** (`apps/web`, `apps/admin-api`, `apps/media-worker`) while sharing 100% of Prisma types, Zod validation schemas, RBAC permissions, and storage adapters.
2. **Zero Type Drift:** Changing a column in Prisma or a field in Zod immediately catches breaking changes across all 3 runtimes during `pnpm typecheck`.
3. **Domain-Agnostic Media Storage:** The database stores only relative `storageKey` strings (e.g., `public/models/dragon/v1735000/master-a1b2.glb`), never hardcoded domains. Switching from R2 dev URLs to `https://cdn.canthogreenexpo.com` takes a single environment variable change.
4. **High-Traffic QR Spike Readiness:** Redis provides singleflight anti-stampede caching, distributed rate limiting, instant RBAC session revocation, and BullMQ job queuing.

```mermaid
flowchart TB
    Root["Monorepo Root (pnpm-workspace.yaml + turbo.json)"]
    Root --> Contracts["packages/contracts (@greenexpo/contracts)<br/>RBAC · Locale Resolver · Zod · DTOs"]
    Root --> Storage["packages/storage (@greenexpo/storage)<br/>Cloudflare R2 / Local S3 Adapter · Presign · Streaming"]
    Root --> DB["packages/db (@greenexpo/db)<br/>Prisma 6 RW/RO · Redis Cache/RL/Revocation · BullMQ"]

    Contracts --> DB
    Contracts --> Web["apps/web (Phase 3)"]
    Contracts --> Admin["apps/admin-api (Phase 2)"]
    Contracts --> Worker["apps/media-worker (Phase 2)"]

    DB --> Web
    DB --> Admin
    DB --> Worker

    Storage --> Web
    Storage --> Admin
    Storage --> Worker
```

---

## 2. Exact Directory & File Map

```text
greenexpoct-code/
├── .gitignore
├── .npmrc                                 # strict-dep-builds=false
├── .env.example                           # Complete template for all 3 runtimes
├── package.json                           # Root scripts (dev:*, build, typecheck, db:*)
├── pnpm-workspace.yaml                    # Workspace globs + pnpm v11 allowBuilds
├── turbo.json                             # Turborepo task dependency graph
├── tsconfig.base.json                     # Shared strict TypeScript compiler options
└── packages/
    ├── contracts/
    │   ├── package.json                   # Exports: ., ./rbac, ./locale, ./schemas, ./types
    │   ├── tsconfig.json
    │   └── src/
    │       ├── index.ts                   # Re-exports all modules
    │       ├── locale.ts                  # VI/EN supported locales + Accept-Language resolver
    │       ├── rbac.ts                    # 2-tier SUPER_ADMIN / ADMIN permission matrix
    │       ├── types.ts                   # PublicProductDTO, PublicTourSceneDTO, AdminUserDTO, MediaJobDTO
    │       └── schemas.ts                 # Zod schemas for auth, users, bilingual CRUD, presign, jobs
    ├── db/
    │   ├── package.json                   # Exports: ., ./redis, ./queue (Prisma 6.19.3 pinned)
    │   ├── tsconfig.json
    │   ├── prisma/
    │   │   ├── schema.prisma              # Full PostgreSQL schema (bilingual, RBAC, MediaJob, indexes)
    │   │   └── seed.ts                    # Production-safe seed (SUPER_ADMIN + 8 products + 4 tours VI/EN)
    │   └── src/
    │       ├── index.ts                   # prisma (RW) + prismaReadOnly (RO) + isDatabaseConfigured()
    │       ├── redis.ts                   # getCachedWithLock, invalidateCatalogCache, revocation, rate-limit
    │       └── queue.ts                   # BullMQ queue factory + enqueueMediaJob()
    └── storage/
        ├── package.json                   # AWS SDK v3 S3 client + presigner
        ├── tsconfig.json
        └── src/
            └── index.ts                   # Deep module: resolveMediaUrl, presign, stream upload/download, deletePrefix
```

---

## 3. Step-by-Step Implementation Guide

### Step 1: Configure the Monorepo Root

1. **`pnpm-workspace.yaml`** — Note that **pnpm v11** blocks native postinstall scripts by default unless listed under `allowBuilds` (without this, `@prisma/engines` and `esbuild` fail to install):
   ```yaml
   packages:
     - "apps/*"
     - "packages/*"

   allowBuilds:
     "@prisma/client": true
     "@prisma/engines": true
     "esbuild": true
     "msedge-tts": true
     "msgpackr-extract": true
     "prisma": true
   ```
2. **`turbo.json`** — Ensure every `build` and `typecheck` depends on `^db:generate` so Prisma Client types always exist before TypeScript runs:
   ```json
   {
     "$schema": "https://turbo.build/schema.json",
     "tasks": {
       "db:generate": { "cache": false },
       "build": { "dependsOn": ["^db:generate", "^build"], "outputs": [".next/**", "!.next/cache/**", "dist/**"] },
       "typecheck": { "dependsOn": ["^db:generate", "^build"] },
       "dev": { "cache": false, "persistent": true }
     }
   }
   ```
3. **`package.json`** — Define root scripts: `dev:web`, `dev:admin`, `dev:worker`, `build`, `typecheck`, `db:generate`, `db:push`, `db:seed`, and `postinstall: pnpm --filter @greenexpo/db db:generate`.

---

### Step 2: Implement `@greenexpo/contracts` (`packages/contracts/src/`)

This package has **zero runtime I/O dependencies** (only `zod`), making it safe to import in browser components, Edge middleware, Node API routes, and workers.

1. **Locale Resolution (`locale.ts`):**
   - `SUPPORTED_LOCALES = ["vi", "en"] as const`, `DEFAULT_LOCALE = "vi"`.
   - `resolveLocale({ explicit, cookieLocale, acceptLanguage })`:
     1. If `explicit` is valid (`vi` or `en`), return it.
     2. Else if `cookieLocale` (`ctge_locale`) is valid, return it.
     3. Else parse `Accept-Language`: if it starts with `en`, return `"en"`; if it starts with `vi`, return `"vi"`; if the header does **not** contain `"vi"` at all (e.g., Japanese, Korean, French, German diplomatic guests), default to `"en"`.
     4. Fallback to `"vi"`.

2. **2-Tier RBAC Matrix (`rbac.ts`):**
   - Define `AdminRole = "SUPER_ADMIN" | "ADMIN"`.
   - Map exact permissions in `ROLE_PERMISSIONS`:
     - **`SUPER_ADMIN`:** All 15 permissions (`products:*`, `tours:*`, `media:*`, `users:read`, `users:manage`, `audit:read`, `system:configure`).
     - **`ADMIN`:** Content & media permissions only (`products:*`, `tours:*`, `media:upload`, `media:read`). Explicitly **denied** `users:*`, `audit:read`, `media:cleanup`, `system:configure`.
   - `canManageUser({ actorId, actorRole, targetId, targetRole })`: Returns `true` **only** when `actorRole === "SUPER_ADMIN"`, `targetId !== actorId`, and `targetRole !== "SUPER_ADMIN"`.

3. **Zod Validation Schemas (`schemas.ts`):**
   - `LoginSchema`: trims email, validates format, password `1..128` chars.
   - `CreateAdminUserSchema`: enforces `password.min(10)` and locks `role: z.literal("ADMIN")` so API callers can never escalate a new user to `SUPER_ADMIN`.
   - `UpsertProductSchema` & `UpsertTourSceneSchema`: validate URL-safe `slug` (`/^[a-z0-9-]+$/`), relative keys (`posterKey`, `glbMasterKey`, `thumbnailKey`, `tourEntryKey`), and require `translations.min(1)`.
   - `PresignUploadSchema`: validates `fileName`, `slug`, `purpose` (`model | raw-3d | tour-zip | image | audio`), and positive integer `sizeBytes`.
   - `CreateMediaJobSchema`: validates `type` (`CONVERT_3D | EXTRACT_TOUR_360 | RENDER_TTS`), `entityType`, `entityId`, `sourceKey`, and `options` (`autoGround`, `losslessKtx2`, `locale`).

---

### Step 3: Implement `@greenexpo/db` (`packages/db/`)

#### 3.1. Prisma 6 Schema (`prisma/schema.prisma`)
Pin both `prisma` and `@prisma/client` to **`6.19.3`**. Implement these 9 models:

| Model | Key Fields & Relations | Required Indexes |
| :--- | :--- | :--- |
| `Product` | `slug @unique`, `category`, `posterKey`, `glbMasterKey`, `glbMobileKey?`, `usdzKey?`, `glbMeta Json`, `status PublishStatus`, `sortOrder` | `@@index([status, sortOrder])`, `@@index([category])` |
| `ProductTranslation` | `productId`, `locale`, `name`, `categoryLabel`, `origin`, `summary`, `story @db.Text`, `traceabilitySteps Json`, `ttsScript @db.Text`, `ttsAudioKey?` | `@@unique([productId, locale])`, `@@index([locale])` |
| `TourScene` | `slug @unique`, `number`, `thumbnailKey`, `tourSourceType`, `tourEntryKey`, `tourStoragePrefix?`, `status`, `sortOrder` | `@@index([status, sortOrder])` |
| `TourSceneTranslation` | `tourSceneId`, `locale`, `title`, `tagline`, `description`, `intro`, `storyLead`, `storyBlocks Json`, `steps Json`, `metrics Json`, `ttsScript`, `ttsAudioKey?` | `@@unique([tourSceneId, locale])`, `@@index([locale])` |
| `TourSceneProduct` | Composite PK `@@id([tourSceneId, productId])`, `sortOrder` | `@@index([productId])` *(prevents seq scan on reverse FK joins/cascades)* |
| `MediaAsset` | `storageKey @unique`, `kind MediaKind`, `mimeType`, `sizeBytes BigInt`, `sha256?`, `status MediaStatus` | `@@index([status, createdAt])`, `@@index([kind])` |
| `AdminUser` | `email @unique`, `fullName`, `passwordHash`, `role AdminRole`, `isActive`, `tokenVersion Int @default(1)`, `createdById?`, `lastLoginAt?` | `@@index([role, isActive])` |
| `AuditLog` | `adminUserId?`, `actorEmail?`, `actorRole?`, `action`, `entityType`, `entityId?`, `ipAddress?`, `userAgent?`, `detail Json?` | `@@index([createdAt])`, `@@index([adminUserId, createdAt])`, `@@index([entityType, entityId])` |
| `MediaJob` | `type MediaJobType`, `status JobStatus`, `progress Int`, `attempts Int`, `entityType`, `entityId?`, `sourceKey`, `options Json`, `resultJson?`, `errorLog?` | `@@index([status, createdAt])`, `@@index([entityType, entityId])` |

#### 3.2. Dual Prisma Clients (`src/index.ts`)
- Export `prisma` (connected to `DATABASE_URL`) for `admin-api` and `media-worker`.
- Export `prismaReadOnly` (connected to `DATABASE_READONLY_URL` if set, otherwise `DATABASE_URL`) for `apps/web`.
- Store singletons on `globalThis` in development to prevent connection pool exhaustion during hot reload.

#### 3.3. Redis Primitives (`src/redis.ts`)
Implement four battle-tested functions using `ioredis`:
1. **`getCachedWithLock<T>({ key, ttlSeconds, fetcher })`:**
   - Check `redis.get(key)`. If hit, return parsed JSON.
   - Try `redis.set("lock:" + key, "1", "EX", 10, "NX")`.
   - If lock not acquired (another replica is already querying Postgres), wait `120ms` and re-read `redis.get(key)`.
   - Otherwise execute `fetcher()`, write `redis.set(key, JSON.stringify(fresh), "EX", ttlSeconds)`, delete lock, and return.
   - If Redis is unavailable, fail open directly to `fetcher()`.
2. **`invalidateCatalogCache()`:** Deletes all `ctge:catalog:*` keys after any Admin write.
3. **`setAdminTokenVersion(adminId, version, isActive)` / `getAdminTokenVersion(adminId)`:** Stores `{ version, isActive }` under `ctge:auth:ver:<adminId>` with 8-day TTL for instant RBAC session revocation.
4. **`checkDistributedRateLimit({ bucket, identifier, maxRequests, windowSeconds })`:** Atomic `INCR` + `EXPIRE` on first hit under `ctge:rl:<bucket>:<identifier>`.

#### 3.4. BullMQ Queue (`src/queue.ts`)
- Export `MEDIA_QUEUE_NAME = "ctge-media-jobs"`.
- **Critical BullMQ Requirement:** `createBullMqConnection()` MUST set `maxRetriesPerRequest: null` and `enableReadyCheck: false` on `ioredis` (otherwise BullMQ throws a startup error).
- Default job options: `attempts: 3`, exponential backoff `5000ms`, `removeOnComplete: { count: 200 }`, `removeOnFail: { count: 200 }`.

#### 3.5. Production-Safe Seed (`prisma/seed.ts`)
- Reads `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`.
- **Fail-fast rule:** If `NODE_ENV === "production"` and `SUPER_ADMIN_PASSWORD` is empty, throw an Error immediately so no default password ever enters production.
- Hashes passwords with `bcrypt.hash(pwd, 12)`.
- Upserts 8 bilingual (`vi` + `en`) 3D products and 4 bilingual (`vi` + `en`) 360° zones linked 2-to-1 via `TourSceneProduct`.

---

### Step 4: Implement `@greenexpo/storage` (`packages/storage/src/index.ts`)

Design this as a **deep module** hiding S3/R2 vs Local Disk behind a tiny, uniform interface:

1. **Key Safety (`normalizeStorageKey`):** Converts backslashes to `/`, strips leading slashes, rejects `..` and `\0` (blocks path traversal).
2. **Dynamic URL Resolution (`resolveMediaUrl`):**
   - Passes through `http://`, `https://`, `/images/`, `/models/`, `/uploads/`.
   - Prepends `MEDIA_CDN_BASE_URL` (e.g., `https://pub-xxx.r2.dev` or `https://cdn.canthogreenexpo.com`) to relative keys.
3. **ContentLength-Locked Presigned Upload (`createUploadPresign`):**
   - Uses `PutObjectCommand` with explicit `ContentLength`, `ContentType`, and `CacheControl` (`private, no-store` for `raw/*`; `public, max-age=31536000, immutable` for `public/*`).
   - Returns `{ driver, uploadUrl, method: "PUT", storageKey, publicUrl, headers, expiresInSeconds }`.
4. **Zero-RAM-Spike Streaming I/O:**
   - `uploadFileFromPath({ storageKey, filePath, contentType })`: streams from disk via `fs.createReadStream(filePath)` with `stat.size`.
   - `downloadToFile(storageKey, destPath)`: streams `GetObjectCommand` response via `stream/promises.pipeline(bodyStream, createWriteStream(destPath))`.
5. **Turbopack Bundle Safety:** Annotate local fallback `path.resolve(/*turbopackIgnore: true*/ DEFAULT_LOCAL_ROOT)` so Next.js 16 Turbopack does not trace the entire project directory into the server bundle.

---

## 4. Security Rules & Common Pitfalls

| Pitfall | Consequence | Mandatory Guard |
| :--- | :--- | :--- |
| Using Redis `allkeys-lru` with BullMQ | Redis silently evicts BullMQ job keys → jobs vanish mid-flight | Keep Redis `maxmemory-policy noeviction` and put strict TTLs on every cache key |
| Omitting `allowBuilds` in `pnpm-workspace.yaml` | `pnpm install` fails on pnpm v11 with `ERR_PNPM_IGNORED_BUILDS` | Explicitly allow `@prisma/client`, `@prisma/engines`, `prisma`, `esbuild`, `msedge-tts` |
| Upgrading Prisma from `6.19.3` to `7/8` | Breaking datasource & client changes | Keep `"prisma": "6.19.3"` and `"@prisma/client": "6.19.3"` pinned |
| Missing `@@index([productId])` on join table | Full table scan when deleting or querying products by tour | Always index every FK column on non-leading composite PK positions |

---

## 5. Verification Checklist

Run from `W:\greencantho\greenexpoct-code`:

```powershell
pnpm install
pnpm db:generate
pnpm --filter @greenexpo/contracts typecheck
pnpm --filter @greenexpo/storage typecheck
pnpm --filter @greenexpo/db typecheck
```

**Acceptance Criteria:**
- [ ] `pnpm install` exits `0` and generates Prisma Client v6.19.3.
- [ ] All 3 shared packages pass `tsc --noEmit` with zero errors.
- [ ] `pnpm db:push` syncs all 9 tables to PostgreSQL cleanly.
- [ ] `SUPER_ADMIN_PASSWORD="StrongPassword123!" pnpm db:seed` creates `SUPER_ADMIN`, 8 bilingual products, and 4 bilingual 360° zones.
