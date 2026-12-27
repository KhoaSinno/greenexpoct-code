# Phase 4 — Admin CMS Studio, Direct R2 Media Pipeline & RBAC Operations UI

> **Module Scope:** Complete frontend workspace & supporting APIs inside `apps/admin-api` (`https://admin.canthogreenexpo.com`, Port `3001`)  
> **Audience:** Junior / Fresher Full-Stack Developers & AI Agents  
> **Dependencies:** Phase 1 (`@greenexpo/contracts`, `@greenexpo/db`, `@greenexpo/storage`), Phase 2 (`admin-api` core auth/CRUD APIs + `media-worker` BullMQ processors).

---

## 1. Module Goal & End-to-End Architecture

Phase 2 delivered the secure backend APIs and a minimal `/login`, `/`, and `/users` shell. Phase 4 turns `apps/admin-api` into a **complete, hand-over-ready Exhibition CMS Studio** so non-technical organizers (`ADMIN`) and platform owners (`SUPER_ADMIN`) can manage all bilingual 3D products, 360° virtual tours, direct-to-R2 media uploads, asynchronous Blender/KTX2/ZIP jobs, printable standee QR codes, orphan cleanup, and security audit logs—without touching a database or CLI.

```mermaid
flowchart LR
    AdminUI["Admin CMS Studio (apps/admin-api)"] --> Shell["AdminShell<br/>Role-Aware Sidebar + Password Change"]
    Shell --> Products["/products (VI/EN Tabs · R2 Direct PUT · 3D Preview · QR Export)"]
    Shell --> Tours["/tours (VI/EN Tabs · External URL / Streaming ZIP · Linked 3D)"]
    Shell --> Jobs["/jobs (Real-Time % Polling · Retry Failed)"]
    Shell --> SuperOnly["SUPER_ADMIN Only"]
    SuperOnly --> Users["/users (Client ADMIN CRUD + Instant Revoke)"]
    SuperOnly --> Media["/media (R2 Asset Inventory + Orphan Cleanup)"]
    SuperOnly --> Audit["/audit (Security & Content Change Log)"]

    Products -->|"1. Presign"| PresignAPI["POST /api/admin/upload/presign"]
    Products -->|"2. Direct PUT (XHR Progress %)"| R2["Cloudflare R2 (raw/ & public/)"]
    Products -->|"3. Enqueue CONVERT_3D / RENDER_TTS"| JobsAPI["POST /api/admin/jobs"]
    Products -->|"4. 1-Click VI -> EN"| TranslateAPI["POST /api/admin/translate<br/>Gemini 3.5 Flash-Lite (~1.3s)"]
    Tours -->|"Direct PUT .zip -> EXTRACT_TOUR_360"| R2
```

---

## 2. Exact Directory & File Map

```text
apps/admin-api/
├── package.json                              # ADD: qrcode + @types/qrcode (for QrExportModal)
└── src/
    ├── types/
    │   └── model-viewer.d.ts                 # ADD: JSX IntrinsicElements declaration for <model-viewer>
    ├── components/
│   ├── AdminShell.tsx                        # Responsive sidebar + mobile drawer + role badge + logout + self password modal
│   ├── DirectR2Uploader.tsx                  # Reusable XHR direct-to-R2 uploader with real-time % bar, drag-drop, size/ext guard
│   ├── BilingualTabs.tsx                     # Reusable VI | EN tab switcher with completion indicator badges
│   ├── GlbLivePreview.tsx                    # Client-side <model-viewer> v4.0.0 preview + 6-point 3D health check before publish
│   ├── JobProgressBadge.tsx                  # Auto-polling (2s) MediaJob status & progress % bar until DONE/FAILED
│   ├── QrExportModal.tsx                     # Generates high-res printable PNG/SVG QR standee codes (?lang=vi & ?lang=en)
│   ├── ProductEditorForm.tsx                 # Full bilingual Product form + R2 uploads + Blender/KTX2 trigger + TTS trigger
│   └── TourEditorForm.tsx                    # Full bilingual 360° Tour form + External URL / R2 ZIP trigger + product linker
├── app/
│   ├── page.tsx                              # Upgraded Dashboard inside AdminShell (live KPIs, recent jobs, quick actions)
│   ├── products/
│   │   ├── page.tsx                          # Searchable/filterable Products table (status badge, VI/EN completeness, QR button)
│   │   ├── new/page.tsx                      # Create new 3D product page
│   │   └── [id]/page.tsx                     # Edit product + trigger 3D optimize + pre-render VI/EN TTS
│   ├── tours/
│   │   ├── page.tsx                          # 360° Zones table (source type, linked products count, QR button)
│   │   ├── new/page.tsx                      # Create new 360° zone
│   │   └── [id]/page.tsx                     # Edit 360° zone + upload .zip directly to R2 + job progress tracker
│   ├── jobs/
│   │   └── page.tsx                          # BullMQ / MediaJob monitor (filter by status/type, view errorLog, retry button)
│   ├── media/
│   │   └── page.tsx                          # SUPER_ADMIN only: MediaAsset table + "Clean Orphan Assets" action
│   ├── audit/
│   │   └── page.tsx                          # SUPER_ADMIN only: searchable AuditLog viewer (actor, IP, action, JSON diff)
│   ├── users/
│   │   └── page.tsx                          # Existing SUPER_ADMIN user manager wrapped in AdminShell
│   └── api/admin/
│       ├── auth/
│       │   └── change-password/route.ts      # POST: authenticated user updates own password (verifies current bcrypt hash)
│       ├── media/
│       │   ├── route.ts                      # GET: list MediaAsset (pagination, filter ACTIVE/ORPHAN/kind)
│       │   ├── register/route.ts             # POST: register direct-to-R2 public asset in MediaAsset table
│       │   └── cleanup/route.ts              # POST (SUPER_ADMIN): delete ORPHAN objects/prefixes from R2 + DB
│       ├── jobs/
│       │   └── [id]/retry/route.ts           # POST: re-enqueue a FAILED MediaJob back into BullMQ
│       └── translate/
│           └── route.ts                      # POST: VI -> EN diplomatic auto-translation via Gemini 3.5 Flash-Lite (Structured JSON)
```

---

## 3. Data Models, TypeScript Contracts & Missing Backend APIs

Add these schemas to `packages/contracts/src/schemas.ts` before building the UI:

```ts
export const ChangeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10, "New password must be at least 10 characters.").max(128),
});

export const RegisterMediaAssetSchema = z.object({
  storageKey: z.string().trim().min(1).max(500),
  kind: z.enum(["GLB_MASTER", "GLB_MOBILE", "USDZ", "IMAGE", "TOUR_ZIP", "TTS_AUDIO", "RAW_3D"]),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});
```

### New & Updated API Endpoints / Contracts to Implement in Phase 4

- **Contract Fix (`packages/contracts/src/schemas.ts`):** Extend `CreateMediaJobSchema.options` to include `ttsScript: z.string().max(5000).optional()` and `slug: z.string().max(80).optional()` (required so Zod does not strip `ttsScript`/`slug` when enqueueing `RENDER_TTS` jobs to `media-worker`).
- **Missing Route Fix (`apps/admin-api/src/app/api/admin/tours/[id]/route.ts`):** Add `GET` handler (`requirePermission(req, "tours:read")`) returning `{ ok: true, tour }` with `translations` and `productLinks` for the `/tours/[id]` editor page.

| Endpoint | Method | Permission | Behavior |
| :--- | :---: | :--- | :--- |
| `/api/admin/auth/change-password` | `POST` | Authenticated | Verifies `currentPassword` against `AdminUser.passwordHash`, hashes `newPassword` (`bcrypt` cost 12), increments `tokenVersion`, re-issues fresh cookie + updates Redis, logs `CHANGE_OWN_PASSWORD`. |
| `/api/admin/media` | `GET` | `media:read` | Returns paginated `MediaAsset` list (`BigInt` `sizeBytes` serialized as `Number` or `string`) + aggregate storage usage. |
| `/api/admin/media/register` | `POST` | `media:upload` | Upserts a newly uploaded R2 object into `MediaAsset` (`ACTIVE`) immediately after browser `PUT` succeeds. |
| `/api/admin/media/cleanup` | `POST` | `media:cleanup` (`SUPER_ADMIN`) | Finds all `MediaAsset` with `status: "ORPHAN"`, calls `deletePrefix()` for `TOUR_ZIP` or `deleteStoredObject()` for single files, deletes DB rows, logs `CLEANUP_ORPHAN_MEDIA`. |
| `/api/admin/jobs/[id]/retry` | `POST` | `media:upload` | Resets a `FAILED` `MediaJob` to `QUEUED` (`progress: 0`, `errorLog: null`) and re-enqueues it via `enqueueMediaJob()`. |
| `/api/admin/translate` | `POST` | `products:write` or `tours:write` | Translates a Vietnamese `ProductTranslation` or `TourSceneTranslation` JSON payload into diplomatic English using **`gemini-3.5-flash-lite`** (`responseMimeType: "application/json"`, `temperature: 0.2`, 15s timeout, Redis rate-limited to `20 req/min/user`). |

---

## 4. Step-by-Step Implementation Flow

### Step 1: Build `AdminShell.tsx` (Role-Aware Layout)
1. Accept `{ session: { email, role }, children }` from a Server Component wrapper (or fetch `/api/admin/auth/me`).
2. Render a fixed left sidebar (`240px` on `lg+`, slide-over drawer on mobile/iPad):
   - **Content Group (visible to `SUPER_ADMIN` & `ADMIN`):** Dashboard (`/`), 3D Products (`/products`), 360° Tours (`/tours`), Media Jobs (`/jobs`).
   - **System Group (visible ONLY when `role === "SUPER_ADMIN"`):** Admin Accounts (`/users`), Media Storage (`/media`), Audit Logs (`/audit`).
3. Footer of sidebar shows user email, colored role badge (`SUPER_ADMIN` gold-on-green; `ADMIN` soft-green), **Change Password** button, and **Sign Out** button (`POST /api/admin/auth/logout`).

### Step 2: Build `DirectR2Uploader.tsx` (Zero-VPS-RAM Upload Engine)
Why **XHR (`XMLHttpRequest`)** instead of `fetch()`? Because `fetch()` does not support upload progress events, whereas `xhr.upload.onprogress` gives smooth `0% → 100%` bars for 150–800 MB 3D/360° files:

1. Validate extension & max file size client-side (matching `presign/route.ts` rules) for instant UX feedback.
2. Call `POST /api/admin/upload/presign` with `{ fileName, slug, purpose, sizeBytes: file.size }`.
3. Execute `xhr.open("PUT", presign.uploadUrl)` with `xhr.setRequestHeader("Content-Type", presign.headers["Content-Type"])` and track `Math.round((e.loaded / e.total) * 100)`.
4. On HTTP `200`, call `POST /api/admin/media/register` (for `public/*` assets) and invoke `onUploaded({ storageKey, publicUrl, sizeBytes })`.
5. Handle CORS or network errors with a clear retry button.

### Step 3: Build `GlbLivePreview.tsx` & `JobProgressBadge.tsx`
- **`GlbLivePreview.tsx`:**
  - Dynamically loads `@google/model-viewer` v4.0.0 and renders `<model-viewer src={resolveUrl(glbMasterKey)} camera-controls auto-rotate />`.
  - Runs lightweight client-side GLB binary header check (validates `glTF` magic bytes `0x46546C67`, version `2`, file size warning if `> 25 MB` uncompressed) and displays green/amber health pills before the admin toggles `PUBLISHED`.
- **`JobProgressBadge.tsx`:**
  - Given `jobId`, polls `GET /api/admin/jobs/${jobId}` every `2000ms` while `status` is `QUEUED` or `PROCESSING`.
  - Stops polling immediately on `DONE` (calls `onComplete(job)`) or `FAILED` (shows expandable `errorLog` + **Retry** button).

### Step 4: Build `ProductEditorForm.tsx` & `/products/*` Pages
1. **Shared Metadata Section:** `slug` (auto-slugified from VI name on create, editable), `category` (`agri | eco | craft | heritage`), `sortOrder`, `traceabilityCode`, `status` (`DRAFT` / `PUBLISHED`).
2. **Bilingual Content Section (`BilingualTabs`):**
   - **Tab 1 (`VI` — Required):** `name`, `categoryLabel`, `origin`, `verifiedLabel`, `summary`, `story`, `producer`, `certification`, dynamic list editor for `traceabilitySteps`, and `ttsScript`.
   - **Tab 2 (`EN` — Recommended for International Guests):** Identical fields in English with a completion checkmark when `name` and `summary` are filled, plus a **"✨ Auto-Translate VI → EN (Gemini)"** button that calls `POST /api/admin/translate` and populates every English field (including `traceabilitySteps` and `ttsScript`) in ~1.3s for quick diplomatic review before saving.
   - **Gemini Model Selection (Benchmarked on Live Key):**
     - Default model: **`gemini-3.5-flash-lite`** (`~1.3s` latency, 100% valid Structured JSON, lowest cost; configurable via `GEMINI_MODEL`).
     - Rejected models from live benchmark: `gemini-2.5-flash-lite` (HTTP 404 deprecated for new keys), `gemini-4-hydrogen` (>15s timeout, too slow for interactive CMS), `gemini-3.5-flash` (~8.8s latency).
     - Read key from `process.env.GEMINI_API_KEY || process.env.GEMINI_API` strictly server-side inside `apps/admin-api` (never expose to `apps/web` or browser).
     - Enforce diplomatic system prompt: preserve Can Tho proper nouns (`Can Tho`, `Cai Rang Floating Market`, `Phong Dien`, `Binh Thuy`, `Ninh Kieu`, `Tay Do`, `Hau River`, `VietGAP`, `OCOP`) and ban technical jargon (`GLB`, `USDZ`, `PBR`, `TTS`, `CMS`).
   - Include a **"Pre-render MP3 Audio"** button in each language tab that calls `POST /api/admin/jobs` (`type: "RENDER_TTS"`, `options: { locale, ttsScript, slug }`) and shows `JobProgressBadge` + `<audio controls>` player when done.
3. **3D & Media Section:**
   - **Poster Image:** `DirectR2Uploader` (`purpose: "image"`) → updates `posterKey`.
   - **Native `.glb` / `.usdz` Direct Upload:** `DirectR2Uploader` (`purpose: "model"`) → updates `glbMasterKey` / `usdzKey` + live `GlbLivePreview`.
   - **Raw `.fbx` / `.obj` / `.zip` Auto-Convert Pipeline:** `DirectR2Uploader` (`purpose: "raw-3d"`) → automatically calls `POST /api/admin/jobs` (`type: "CONVERT_3D"`, `options: { autoGround: true, losslessKtx2: true }`) → displays `JobProgressBadge` → auto-refreshes `glbMasterKey` and `usdzKey` on completion.
4. **Printable QR Standee Export (`QrExportModal.tsx`):**
   - Generates two high-resolution (`1024×1024`) downloadable PNG QR codes per product:
     - Vietnamese Standee: `https://canthogreenexpo.com/san-pham/${slug}?lang=vi`
     - English / International Standee: `https://canthogreenexpo.com/san-pham/${slug}?lang=en`

### Step 5: Build `TourEditorForm.tsx` & `/tours/*` Pages
1. **Shared Fields:** `slug`, `number` (`01`..`04`), `zoneColor`, `thumbnailKey` (via `DirectR2Uploader`), `status`, `sortOrder`, multi-select checklist to link `relatedProductIds`.
2. **Tour Source Mode Switch:**
   - **`EXTERNAL_URL`:** Input field for Panoee / external 360° HTTPS URL.
   - **`ZIP_PACKAGE`:** `DirectR2Uploader` (`purpose: "tour-zip"`, accepts `.zip` up to `800 MB`) → enqueues `POST /api/admin/jobs` (`type: "EXTRACT_TOUR_360"`) → `JobProgressBadge` streams real-time `%` progress while `media-worker` extracts and uploads tiles to R2 → populates `tourEntryKey` & `tourStoragePrefix` automatically.
3. **Bilingual Content (`VI` / `EN` Tabs):** `title`, `tagline`, `location`, `zone`, `description`, `intro`, `storyLead`, dynamic editors for `storyBlocks`, `steps`, `metrics`, and `ttsScript` + **"Pre-render MP3 Audio"** button.

### Step 6: Build `/jobs`, `/media`, and `/audit` Pages
- **`/jobs`:** Live table of recent 50 `MediaJob` rows with auto-refresh every 5s when any job is active, expandable `errorLog`, and **Retry** button on `FAILED` jobs.
- **`/media` (`SUPER_ADMIN` only):** Displays total stored bytes, filter tabs (`ALL`, `ACTIVE`, `ORPHAN`), and a red **"Clean All Orphan Assets"** button with confirmation modal calling `POST /api/admin/media/cleanup`.
- **`/audit` (`SUPER_ADMIN` only):** Displays latest 100 `AuditLog` entries with timestamp, actor email + role badge, action pill (`LOGIN_SUCCESS`, `CREATE_PRODUCT`, `UPDATE_ADMIN_USER`, etc.), entity ID, IP address, and expandable JSON `detail`.

---

## 5. Security Rules & Common Pitfalls

| Pitfall | Risk | Mandatory Safeguard |
| :--- | :--- | :--- |
| Serializing Prisma `BigInt` (`MediaAsset.sizeBytes`) directly in `NextResponse.json()` | Runtime crash: `TypeError: Do not know how to serialize a BigInt` | Always convert `sizeBytes: Number(row.sizeBytes)` (or `.toString()`) before returning JSON |
| Allowing `ADMIN` to access `/media` cleanup or `/audit` by direct URL | Privilege escalation if UI hides link but API does not guard | Enforce `requirePermission(req, "media:cleanup")` and `requirePermission(req, "audit:read")` on every backend route AND check `session.role === "SUPER_ADMIN"` in Server Component pages |
| Direct R2 `PUT` blocked by browser CORS | Upload hangs or fails with `NetworkError` | Verify R2 bucket CORS includes `https://admin.canthogreenexpo.com` and `http://localhost:3001` with `AllowedMethods: ["GET", "HEAD", "PUT"]` |
| Deleting a `Product` or `TourScene` without marking its R2 files `ORPHAN` | Storage bloat on R2 over time | When replacing or deleting keys in `PUT`/`DELETE`, mark old `MediaAsset` rows `status: "ORPHAN"` so `/media` cleanup reclaims space safely |

---

## 6. Verification Checklist

```powershell
# Local typecheck & build
pnpm --filter @greenexpo/admin-api typecheck
pnpm --filter @greenexpo/admin-api build
```

**End-to-End Acceptance Criteria (on `https://admin.canthogreenexpo.com`):**
- [ ] `SUPER_ADMIN` sees all 7 sidebar links; client `ADMIN` sees only Dashboard, 3D Products, 360° Tours, and Media Jobs.
- [ ] Creating/editing a product with both `VI` and `EN` tabs saves cleanly, invalidates Redis cache, and updates `https://canthogreenexpo.com` within 1 second.
- [ ] Uploading a `.glb` or `.fbx` file uploads directly to Cloudflare R2 with a live `%` bar (check Network tab: `PUT` goes to `*.r2.cloudflarestorage.com`, NOT `admin.canthogreenexpo.com`).
- [ ] Uploading a 360° `.zip` enqueues `EXTRACT_TOUR_360`, displays `%` progress until `DONE`, and serves the extracted `index.html` from R2 CDN.
- [ ] Clicking **Pre-render MP3 Audio** for `VI` and `EN` stores static `.mp3` files on R2 and binds `ttsAudioKey`.
- [ ] Downloading QR Standee PNGs produces scannable codes pointing to `?lang=vi` and `?lang=en`.
- [ ] `SUPER_ADMIN` can view `AuditLog` entries for all actions above and clean `ORPHAN` assets on `/media`.
