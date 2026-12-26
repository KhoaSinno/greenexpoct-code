# Phase 1 — Monorepo Foundation, Database Schema, RBAC Contracts & Storage

> **Packages:** `@greenexpo/contracts`, `@greenexpo/db`, `@greenexpo/storage`  
> **Standards Applied:** `codebase-design` (deep modules & seams), `supabase-postgres-best-practices`, `prisma-client-api`, `security-review`.

---

## 1. `@greenexpo/contracts` (`packages/contracts`)

Single source of truth for validation, authorization, and localization shared across all 3 runtimes:

- **Locale Resolver (`src/locale.ts`):**
  - Supports `SUPPORTED_LOCALES = ["vi", "en"]` (extensible to `ja`, `ko`, `zh` without schema migrations).
  - `resolveLocale()` resolves priority: explicit parameter → `ctge_locale` cookie → `Accept-Language` header (any non-Vietnamese international guest defaults to `en`).
- **2-Tier RBAC Matrix (`src/rbac.ts`):**
  - **`SUPER_ADMIN`:** Full system access — manages `ADMIN` accounts (`users:read`, `users:manage`), views `AuditLog` (`audit:read`), triggers orphan media cleanup (`media:cleanup`), configures system settings (`system:configure`), plus all content permissions.
  - **`ADMIN`** (handed over to exhibition client): Manages Products, 360° Tours, bilingual content, and media uploads (`products:*`, `tours:*`, `media:upload`, `media:read`). Blocked from user management, audit logs, and system configuration.
  - `canManageUser()` enforces that nobody can modify/deactivate themselves or any `SUPER_ADMIN`.
- **Zod Schemas (`src/schemas.ts`):** Strict input validation for Login, Admin User CRUD, bilingual Product/Tour upserts, Presign upload requests, and MediaJob creation.

---

## 2. `@greenexpo/db` (`packages/db`)

### 2.1. PostgreSQL + Prisma 6 Schema (`prisma/schema.prisma`)
Pinned to **Prisma `6.19.3`**. Key production upgrades over the prototype:

- **Bilingual Normalized Tables:**
  - `Product` + `ProductTranslation` (`@@unique([productId, locale])`)
  - `TourScene` + `TourSceneTranslation` (`@@unique([tourSceneId, locale])`)
  - Allows adding future languages by inserting rows without altering core tables.
- **Relative `storageKey` Storage (Domain-Agnostic):**
  - Core models store relative keys (`posterKey`, `glbMasterKey`, `glbMobileKey`, `usdzKey`, `thumbnailKey`, `tourEntryKey`, `ttsAudioKey`) instead of hardcoded absolute URLs.
  - Switching between R2 dev URL (`pub-*.r2.dev`) and custom CDN (`cdn.canthogreenexpo.com`) requires changing only `MEDIA_CDN_BASE_URL`.
- **RBAC & Instant Revocation:**
  - `AdminUser` includes `role AdminRole`, `isActive Boolean`, `tokenVersion Int`, `createdById String?`.
  - `AuditLog` tracks `adminUserId`, `actorEmail`, `actorRole`, `action`, `entityType`, `entityId`, `ipAddress`, `userAgent`, `detail`.
- **Unified Async Queue Table (`MediaJob`):**
  - Supports `CONVERT_3D`, `EXTRACT_TOUR_360`, `RENDER_TTS`, `CLEANUP_PREFIX` with `progress`, `attempts`, `resultJson`, `errorLog`.
- **Production Indexes:**
  - Added missing FK index `@@index([productId])` on `TourSceneProduct`.
  - Added `@@index([adminUserId, createdAt])` and `@@index([entityType, entityId])` on `AuditLog`.
  - Added `@@index([status, sortOrder])` on `Product` and `TourScene`, and `@@index([status, createdAt])` on `MediaJob`.

### 2.2. Dual Prisma Clients (`src/index.ts`)
- `prisma`: Full Read/Write client for `admin-api` and `media-worker`.
- `prismaReadOnly`: Uses `DATABASE_READONLY_URL` (falls back to `DATABASE_URL`) for `apps/web` to enforce least privilege.

### 2.3. Redis Layer (`src/redis.ts`) & BullMQ (`src/queue.ts`)
- **`getCachedWithLock()`:** Anti-stampede (singleflight) cache with short NX lock so 3,000 simultaneous QR scans trigger only **1 PostgreSQL query** on cache miss. All cache keys enforce explicit TTLs (safe with Redis `noeviction`).
- **`setAdminTokenVersion()` / `getAdminTokenVersion()`:** Mirrors `tokenVersion` & `isActive` in Redis so suspending an `ADMIN` invalidates active JWT sessions immediately.
- **`checkDistributedRateLimit()`:** Sliding-window Redis rate limiter shared across replicas (used on `/api/admin/auth/login` and `/api/tts`).
- **`getMediaQueue()` / `enqueueMediaJob()`:** BullMQ queue (`ctge-media-jobs`) with 3 retries and exponential backoff.

### 2.4. Bilingual Seed (`prisma/seed.ts`)
- Seeds `SUPER_ADMIN` (enforces `SUPER_ADMIN_PASSWORD` in `production`—never falls back to a default password in prod), optional `CLIENT_ADMIN`, 8 bilingual (`vi`/`en`) 3D products, and 4 bilingual (`vi`/`en`) 360° tour zones with linked products.

---

## 3. `@greenexpo/storage` (`packages/storage`)

Deep module abstracting **Cloudflare R2 (S3-compatible)** and **Local Disk**:

- **`resolveMediaUrl(keyOrUrl)`:** Resolves relative `storageKey` via `MEDIA_CDN_BASE_URL` at read time while passing through external `https://` and static `/images/` paths.
- **`createUploadPresign()`:** Generates `ContentLength`-locked presigned `PUT` URLs (`CacheControl: public, max-age=31536000, immutable` for `public/*`, `private, no-store` for `raw/*`) so large uploads bypass VPS Node.js RAM completely.
- **`uploadFileFromPath()` & `downloadToFile()`:** Stream-based S3 transfers using `fs.createReadStream` / `stream/promises.pipeline` for zero RAM spikes on 200–800 MB assets.
- **`deletePrefix()`:** Batch-deletes versioned 360° tile prefixes (`ListObjectsV2` + `DeleteObjects`).
