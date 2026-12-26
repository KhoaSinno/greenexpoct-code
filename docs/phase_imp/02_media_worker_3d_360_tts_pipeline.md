# Phase 2 — Isolated Media Worker (Lossless 3D, Streaming 360° & Pre-Rendered TTS)

> **Runtime:** `apps/media-worker` (`@greenexpo/media-worker`)  
> **Container:** Internal-only Docker service (`2.5 GB RAM` / `1.5 vCPU` cap, `WORKER_CONCURRENCY=1`)  
> **Base Image:** `node:22-bookworm-slim` + **Blender 4.2.3 LTS** + **`@gltf-transform/cli`**

---

## 1. Design Goal: High-Fidelity Visuals Without Web Server Risk

Exhibition artifacts require **maximum visual sharpness** (no blur or lossy decimation of hero models) while remaining stable on mobile Safari/Chrome VRAM budgets. All heavy I/O and CPU jobs are decoupled from HTTP request handlers into `apps/media-worker`:

```mermaid
sequenceDiagram
    participant Admin as Admin Browser
    participant API as apps/admin-api
    participant R2 as Cloudflare R2
    participant Queue as Redis (BullMQ)
    participant Worker as apps/media-worker
    participant DB as PostgreSQL

    Admin->>API: POST /api/admin/upload/presign (fileName, exactSize)
    API-->>Admin: ContentLength-locked Presigned PUT URL (raw/...)
    Admin->>R2: Direct PUT Upload (zero VPS RAM usage)
    Admin->>API: POST /api/admin/jobs (CONVERT_3D | EXTRACT_TOUR_360)
    API->>DB: Insert MediaJob (QUEUED)
    API->>Queue: Enqueue BullMQ Job
    Worker->>Queue: Pop Job (concurrency = 1)
    Worker->>R2: Stream download raw file to /tmp
    Worker->>Worker: Process (Blender + Meshopt/KTX2 OR yauzl Streaming Unzip)
    Worker->>R2: Upload immutable assets to public/...
    Worker->>DB: Atomic Transaction (MediaAsset + Entity + MediaJob DONE)
    Worker->>Queue: Invalidate Redis Catalog Cache
```

---

## 2. Job Processors (`apps/media-worker/src/processors/`)

### 2.1. Lossless 3D Pipeline (`convert-3d.ts` + `scripts/convert_3d.py`)
1. Streams source `.fbx`, `.obj`, `.zip`, or `.glb` from R2 `raw/3d/` to an isolated temp directory.
2. Runs **Blender 4.2 LTS** headless (`--background --python scripts/convert_3d.py`):
   - Validates Zip-Slip if source is `.zip`.
   - Auto-grounds model center/base (`--auto-ground`) for accurate mobile AR floor placement.
   - Exports raw `.glb` (Web + Android Scene Viewer) and `.usdz` (iOS AR Quick Look) with polycount/dimension diagnostics.
3. Runs **`gltf-transform`** lossless GPU optimization:
   - **`meshopt --level high`:** Preserves 100% of original triangles while cutting network transfer size by 50–70%.
   - **`uastc --level 2 --rdo --zstd 18` (KTX2 UASTC):** GPU-native texture compression retaining near-lossless 4K sharpness while reducing mobile GPU VRAM consumption by 4×–6×.
   - Gracefully falls back to the raw Blender GLB if `toktx` is unavailable in a local dev environment.
4. Streams `master-<hash>.glb` and `ios-<hash>.usdz` to `public/models/<slug>/v<ts>/` with `Cache-Control: public, max-age=31536000, immutable` and updates `Product.glbMasterKey`, `usdzKey`, and `MediaAsset` atomically.

### 2.2. Streaming 360° Tour Extractor (`extract-tour-360.ts`)
- Replaces in-memory `AdmZip` with **`yauzl` streaming reader** directly from worker `/tmp` disk.
- **Pass 1 (Central Directory Audit):** Blocks Zip-Slip (`..`, absolute/drive paths, null bytes), enforces strict static web extension whitelist (including `.webp`, `.avif`, `.ktx2`, `.glb`), caps at `25,000` files (supporting 16K multi-res tile pyramids) and `1 GB` uncompressed limit.
- **Pass 2 (Bounded Concurrent Upload):** Streams each tile and uploads to `public/tours/<slug>/v<ts>/` with concurrency `16`. Sets `max-age=300, must-revalidate` for `.html`/`.xml` entry files and `max-age=31536000, immutable` for tiles/media.
- Marks previous `tourStoragePrefix` as `ORPHAN` for safe background cleanup.

### 2.3. Pre-Rendered Bilingual TTS (`render-tts.ts`)
- Synthesizes `vi` (`vi-VN-HoaiMyNeural`) and `en` (`en-US-AriaNeural`) MP3 narration via `msedge-tts`, hashes content (`sha256`), uploads static immutable MP3 to `public/audio/...`, and stores `ttsAudioKey` on `ProductTranslation` / `TourSceneTranslation`.
- Eliminates runtime dependency on third-party TTS APIs during live high-traffic events.

### 2.4. Queue Execution & Resilience (`src/index.ts`)
- Primary mode: **BullMQ Worker** over Redis (`lockDuration: 240_000ms`, graceful `SIGINT`/`SIGTERM` shutdown, real-time `progress` percentage written to both BullMQ and `MediaJob.progress`).
- Local fallback mode: Atomic PostgreSQL polling using `SELECT id FROM "MediaJob" WHERE status = 'QUEUED' ORDER BY "createdAt" ASC FOR UPDATE SKIP LOCKED LIMIT 1` when `REDIS_URL` is unset.
