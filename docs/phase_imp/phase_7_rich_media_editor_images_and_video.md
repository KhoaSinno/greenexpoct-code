# Phase 7: Rich Media Editor — Inline Images, Two-Tier Video & Orphan-Safe R2 Pipeline

> **Status:** Planned (Approved Architecture)
> **Scope:** `@greenexpo/db`, `@greenexpo/storage`, `@greenexpo/contracts`, `apps/admin-api`, `apps/web`
> **Applies To:** Both **3D Products** (`ProductTranslation.story`) and **360° Tour Zones** (`TourSceneTranslation.intro`)

---

## 1. Module Goal & Architecture Diagram

### Goal
Enable Admin CMS users to insert **high-resolution images** and **two-tier videos** directly inside Product descriptions (`story`) and 360° Tour descriptions (`intro`) while maintaining:
1. **Zero Base64 bloat in PostgreSQL / Redis:** Every image and short video uploads directly from the browser to **Cloudflare R2** via presigned `PUT` URLs (`Cache-Control: public, max-age=31536000, immutable`).
2. **Sub-second QR scan load times on mobile/4G/foldable devices:**
   - Inline images are converted client-side to crisp **WebP** (`max 1600px`, `quality 0.88`) with explicit `width`/`height` attributes (Zero CLS) and `loading="lazy" decoding="async"`.
   - **Video Mode A (YouTube / Vimeo):** Rendered on `apps/web` as a **Click-to-Play Lite-Embed Facade** (`youtube-nocookie.com` / `player.vimeo.com`). Zero `<iframe>` JavaScript is loaded until the visitor clicks Play.
   - **Video Mode B (Short R2 MP4 / WebM ≤ 50 MB):** Browser automatically captures a **WebP Poster Frame** via `<video> + <canvas>` before uploading both the poster and video to R2. Rendered with `<video preload="none" poster="..." controls playsInline>` so **0 bytes of video** download until Play, then streamed via R2 HTTP Range Requests (`206 Partial Content`) with zero egress fees.
3. **Strict XSS Prevention:** Public HTML sanitizer enforces an exact tag/attribute allowlist and validates every `src`/`poster` against `MEDIA_CDN_BASE_URL` and strict YouTube/Vimeo ID regexes.
4. **100% Safe Bilingual Auto-Translate (VI → EN):** Media HTML blocks are tokenized into `[[MEDIA_N]]` placeholders before calling Gemini `gemini-3.5-flash-lite` and restored verbatim afterward so URLs and attributes can never be altered or hallucinated.
5. **Automatic R2 Orphan Tracking:** Saving or editing a Product or Tour reconciles all R2 `storageKey`s referenced in `story`/`intro` (both `vi` and `en`), marking removed inline media as `ORPHAN` for 1-click cleanup in **Kho Media R2**.

### Architecture Flow

```mermaid
flowchart LR
    subgraph AdminBrowser["Admin Browser (Tiptap RichTextEditor)"]
        IMG["Insert / Drop / Paste Image"] --> WEBP["Canvas -> WebP + W/H"]
        VID["Insert Short Video (<= 50MB)"] --> POSTER["Video+Canvas -> Poster WebP"]
        EMB["Paste YouTube / Vimeo URL"] --> PARSE["Extract Provider + Strict Video ID"]
    end

    subgraph AdminAPI["apps/admin-api (Control Plane)"]
        PRESIGN["POST /api/admin/upload/presign"]
        REG["POST /api/admin/media/register"]
        TRANS["POST /api/admin/translate<br/>(Tokenize [[MEDIA_N]] Shield)"]
        SAVE["PUT /api/admin/products|tours/[id]<br/>(Reconcile MediaAsset ACTIVE/ORPHAN)"]
    end

    subgraph Storage["Cloudflare R2 (Zero Egress)"]
        R2IMG["public/images/{slug}/inline-*.webp"]
        R2VID["public/videos/{slug}/clip-*.mp4"]
    end

    subgraph PublicWeb["apps/web (canthogreenexpo.com)"]
        SAN["sanitizeRichText() Allowlist"]
        REN["RichContentRenderer<br/>Lazy Images + Lightbox<br/>Click-to-Play YT/Vimeo Facade<br/>R2 Video preload=none"]
    end

    WEBP --> PRESIGN --> R2IMG
    POSTER --> PRESIGN --> R2VID
    R2IMG --> REG
    R2VID --> REG
    PARSE --> SAVE
    AdminBrowser --> TRANS
    AdminBrowser --> SAVE
    SAVE --> PublicWeb
    SAN --> REN
```

---

## 2. Exact Directory & File Map

| Action | File Path | Single Responsibility |
| :--- | :--- | :--- |
| **Edit** | `packages/db/prisma/schema.prisma` | Add `VIDEO` to `MediaKind` enum (keeping Prisma pinned at `6.19.3`). |
| **Edit** | `packages/storage/src/index.ts` | Add `"public/videos"` to `StorageFolder` union type. |
| **Edit** | `packages/contracts/src/schemas.ts` | Add `"video"` to `PresignUploadSchema.purpose`, `"VIDEO"` to `RegisterMediaAssetSchema.kind`, and raise `story` / `intro` max length (e.g. `25000` / `15000` chars) to accommodate rich HTML markup. |
| **Edit** | `apps/admin-api/src/app/api/admin/upload/presign/route.ts` | Allow `.mp4` (`video/mp4`, max `50 MB`) and `.webm` (`video/webm`, max `50 MB`) into `"public/videos"`. |
| **Edit** | `apps/admin-api/src/lib/image-to-webp.ts` | Export `convertImageToWebpWithMeta()` returning `{ file, width, height }` alongside existing `convertImageToWebp()`. |
| **Create** | `apps/admin-api/src/lib/video-poster.ts` | Extract a crisp WebP poster thumbnail (`max 1280px`) and `{ width, height, duration }` from a local `.mp4`/`.webm` `File` using browser `<video>` + `<canvas>`. |
| **Create** | `apps/admin-api/src/lib/editor-media-upload.ts` | Shared client helper: presign → XHR PUT to R2 (with progress callback) → register `MediaAsset` (`IMAGE` or `VIDEO`). |
| **Create** | `apps/admin-api/src/lib/tiptap-media-extensions.ts` | Three clean custom Tiptap nodes: `FigureImage`, `R2Video`, and `VideoEmbed` (YouTube/Vimeo URL parser + strict ID extractor). |
| **Edit** | `apps/admin-api/src/components/RichTextEditor.tsx` | Add toolbar buttons (`Chèn ảnh`, `Chèn Video R2`, `Nhúng YouTube/Vimeo`), inline upload progress indicator, drag-and-drop & clipboard paste interception (blocking Base64), and accept `slug` + `cdnBaseUrl` props. |
| **Edit** | `apps/admin-api/src/components/ProductEditorForm.tsx` | Pass `slug` and `cdnBaseUrl` to `<RichTextEditor />`. |
| **Edit** | `apps/admin-api/src/components/TourEditorForm.tsx` | Pass `slug` and `cdnBaseUrl` to `<RichTextEditor />`. |
| **Edit** | `apps/admin-api/src/app/api/admin/translate/route.ts` | Add `protectMediaBlocks()` / `restoreMediaBlocks()` token shield around `story` and `intro` HTML before/after Gemini `gemini-3.5-flash-lite` translation. |
| **Create** | `apps/admin-api/src/lib/media-reconcile.ts` | Extract all R2 `storageKey`s from HTML (`data-storage-key` or `MEDIA_CDN_BASE_URL` URLs) and reconcile `MediaAsset.status` (`ACTIVE` ↔ `ORPHAN`) on Product/Tour update or delete. |
| **Edit** | `apps/admin-api/src/app/api/admin/products/[id]/route.ts` | Invoke `reconcileRichMediaAssets()` inside `PUT` and `DELETE`. |
| **Edit** | `apps/admin-api/src/app/api/admin/tours/[id]/route.ts` | Invoke `reconcileRichMediaAssets()` inside `PUT` and `DELETE`. |
| **Edit** | `apps/web/src/lib/sanitize-html.ts` | Upgrade zero-dependency allowlist sanitizer (accepting server-side `cdnBaseUrl`) to safely permit `<figure>`, `<figcaption>`, `<img>`, `<video>`, `<div data-video-embed>` with strict attribute & CDN origin validation, plus dynamic `data-storage-key` URL re-resolution. |
| **Edit** | `apps/web/src/lib/catalog.ts` | Sanitize and resolve `story` / `intro` HTML on the server using `process.env.MEDIA_CDN_BASE_URL` (zero extra `NEXT_PUBLIC_*` Dokploy env vars needed). |
| **Edit** | `apps/web/src/app/globals.css` | Add lightweight GPU-accelerated keyframes (`gvFadeIn`, `gvFadeScaleIn`, `gvShimmer`) with `@media (prefers-reduced-motion: reduce)` guard. |
| **Create** | `apps/web/src/components/RichContentRenderer.tsx` | Client component for `apps/web` that renders sanitized rich HTML and hydrates: (1) Click-to-Play YouTube/Vimeo Facades with cross-fade transition, (2) Shimmer-to-fade-in lazy inline images with Click-to-Zoom Lightbox modal, (3) Responsive R2 `<video preload="none" playsInline>` cards in Light & Dark modes. |
| **Edit** | `apps/web/src/components/ProductDetailView.tsx` | Render `product.story` via `<RichContentRenderer />`. |
| **Edit** | `apps/web/src/components/Tour360DetailView.tsx` | Render `scene.intro` via `<RichContentRenderer />`. |

---

## 3. Data Models, TypeScript Interfaces & Validation Contracts

### 3.1 Prisma Schema (`packages/db/prisma/schema.prisma`)
Add `VIDEO` to `MediaKind`:
```prisma
enum MediaKind {
  GLB_MASTER
  GLB_MOBILE
  USDZ
  IMAGE
  VIDEO
  TOUR_ZIP
  TTS_AUDIO
  RAW_3D
}
```
> **Production DB Note:** After deploying, run `pnpm db:push` (or `ALTER TYPE "MediaKind" ADD VALUE IF NOT EXISTS 'VIDEO';`) inside the `admin-api` container. Adding an enum value in PostgreSQL 16 is non-destructive and zero-downtime.

### 3.2 Storage Folder (`packages/storage/src/index.ts`)
```ts
export type StorageFolder =
  | "public/models"
  | "public/images"
  | "public/videos"
  | "public/audio"
  | "public/tours"
  | "raw/3d"
  | "raw/tours";
```

### 3.3 Zod Contracts (`packages/contracts/src/schemas.ts`)
```ts
export const PresignUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  slug: z.string().trim().min(1).max(80).default("asset"),
  prefix: z.string().trim().max(40).optional(),
  purpose: z.enum(["model", "raw-3d", "tour-zip", "image", "video", "audio"]),
  sizeBytes: z.number().int().positive("Dung lượng file phải lớn hơn 0."),
});

export const RegisterMediaAssetSchema = z.object({
  storageKey: z.string().trim().min(1).max(500),
  kind: z.enum([
    "GLB_MASTER",
    "GLB_MOBILE",
    "USDZ",
    "IMAGE",
    "VIDEO",
    "TOUR_ZIP",
    "TTS_AUDIO",
    "RAW_3D",
  ]),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});
```
Also update max lengths:
- `ProductTranslationInputSchema.story`: `.max(25000)`
- `TourTranslationInputSchema.intro`: `.max(15000)`

### 3.4 Canonical Rich HTML Format (Stored in `story` / `intro`)
Every rich media block uses clean, deterministic, portable HTML with `data-storage-key` for reliable orphan tracking and future CDN domain changes:

1. **Inline Image (`FigureImage` node):**
```html
<figure data-media-type="image">
  <img
    src="https://pub-xxx.r2.dev/public/images/cay-da-tram-tuoi/inline-a1b2c3d4.webp"
    data-storage-key="public/images/cay-da-tram-tuoi/inline-a1b2c3d4.webp"
    alt="Cận cảnh gốc cây đa trăm tuổi"
    width="1200"
    height="800"
    loading="lazy"
    decoding="async"
  />
  <figcaption>Cận cảnh gốc cây đa trăm tuổi tại Cần Thơ</figcaption>
</figure>
```

2. **Short R2 Video (`R2Video` node — MP4/WebM ≤ 50 MB):**
```html
<figure data-media-type="video">
  <video
    src="https://pub-xxx.r2.dev/public/videos/cay-da-tram-tuoi/clip-e5f6a7b8.mp4"
    poster="https://pub-xxx.r2.dev/public/images/cay-da-tram-tuoi/vposter-11223344.webp"
    data-storage-key="public/videos/cay-da-tram-tuoi/clip-e5f6a7b8.mp4"
    data-poster-key="public/images/cay-da-tram-tuoi/vposter-11223344.webp"
    controls
    playsinline
    preload="none"
  ></video>
  <figcaption>Video quy trình chăm sóc sinh thái</figcaption>
</figure>
```

3. **YouTube / Vimeo Embed (`VideoEmbed` node — Zero Eager Iframe):**
```html
<div
  data-video-embed="true"
  data-provider="youtube"
  data-video-id="dQw4w9WgXcQ"
  data-title="Giới thiệu sản phẩm Cần Thơ"
></div>
```
> **Why store a `<div>` with `data-provider` + `data-video-id` instead of `<iframe>`?**
> - Eliminates raw `<iframe>` injection risks in the HTML sanitizer.
> - Allows `apps/web` to render a fast, accessible, branded **Click-to-Play Facade** without shipping YouTube's heavy ~1 MB embed JS on page load.

---

## 4. Step-by-Step Implementation Flow

### Step 1: Update Database Enum, Storage Folder & Upload Presign Rules
1. Add `VIDEO` to `MediaKind` in `packages/db/prisma/schema.prisma` and run `pnpm --filter @greenexpo/db db:generate`.
2. Add `"public/videos"` to `StorageFolder` in `packages/storage/src/index.ts`.
3. Update `packages/contracts/src/schemas.ts` with `"video"` / `"VIDEO"` and expanded `story`/`intro` limits.
4. In `apps/admin-api/src/app/api/admin/upload/presign/route.ts`, add to `EXTENSION_RULES`:
```ts
".mp4":  { folder: "public/videos", contentType: "video/mp4", maxMB: 50 },
".webm": { folder: "public/videos", contentType: "video/webm", maxMB: 50 },
```

### Step 2: Client-Side WebP Dimensions & Video Poster Extraction
1. In `apps/admin-api/src/lib/image-to-webp.ts`, add `convertImageToWebpWithMeta(file, maxDimension = 1600, quality = 0.88)` returning:
   ```ts
   export interface OptimizedImageResult {
     file: File;
     width: number;
     height: number;
   }
   ```
2. Create `apps/admin-api/src/lib/video-poster.ts`:
   - Enforce client-side guard: reject files `> 50 * 1024 * 1024` bytes or non-`video/mp4` / `video/webm` before hitting presign API.
   - Create an offscreen `<video muted playsInline preload="metadata">` from `URL.createObjectURL(file)`.
   - Wait for `loadedmetadata`, seek to `Math.min(0.5, video.duration / 4)` (avoids black frame at `t = 0`), draw to `<canvas>` capped at `1280px`, export via `canvas.toBlob(..., "image/webp", 0.85)`, and revoke the Object URL in `finally`.
   - If poster capture fails (e.g. exotic codec), gracefully return `posterFile: null` so upload still succeeds.
3. Create `apps/admin-api/src/lib/editor-media-upload.ts`:
   - `uploadInlineImage(file, slug, onProgress?)`: runs `convertImageToWebpWithMeta` → calls `/api/admin/upload/presign` (`purpose: "image"`, `prefix: "inline"`) → XHR `PUT` to R2 → calls `/api/admin/media/register` (`kind: "IMAGE"`) → returns `{ storageKey, publicUrl, width, height }`.
   - `uploadInlineVideo(file, slug, onProgress?)`: runs `extractVideoPoster` → uploads poster WebP (if captured) → uploads video (`purpose: "video"`, `prefix: "clip"`, `kind: "VIDEO"`) → returns `{ storageKey, publicUrl, posterKey, posterUrl }`.

### Step 3: Custom Tiptap Media Extensions & Upgraded `RichTextEditor`
No heavy third-party packages are required — `@tiptap/core` is already bundled inside `@tiptap/react` (`^2.11.5`).
1. Create `apps/admin-api/src/lib/tiptap-media-extensions.ts` defining:
   - `parseVideoEmbedUrl(rawUrl: string): { provider: "youtube" | "vimeo"; videoId: string } | null`:
     - Supports `youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/shorts/...`, `youtube.com/embed/...` (strict 11-char `[A-Za-z0-9_-]{11}` ID).
     - Supports `vimeo.com/{digits}` and `player.vimeo.com/video/{digits}` (strict `^\d{5,15}$` ID).
   - `FigureImage` (`Node.create`): atom or figure-with-caption node rendering responsive preview inside the editor with a hover delete/caption edit action.
   - `R2Video` (`Node.create`): renders `<video controls preload="metadata" poster={...} src={...} className="w-full rounded-xl" />` inside the editor.
   - `VideoEmbed` (`Node.create`): renders a clean preview card inside the editor showing the YouTube thumbnail (`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`) or Vimeo badge + provider label.
2. Upgrade `apps/admin-api/src/components/RichTextEditor.tsx`:
   - Accept optional `slug?: string` and `cdnBaseUrl?: string`.
   - Add 3 toolbar buttons separated by a divider:
     - **Chèn ảnh** (`ImagePlus` icon) → opens hidden `<input type="file" accept="image/*" />`.
     - **Tải Video MP4 (≤ 50 MB)** (`Film` icon) → opens hidden `<input type="file" accept="video/mp4,video/webm" />`.
     - **Nhúng YouTube / Vimeo** (`Youtube` / `PlaySquare` icon) → opens compact inline popover input for URL + optional title.
   - Implement `editorProps.handleDrop` and `editorProps.handlePaste`:
     - If clipboard/drop contains `File` items with `image/*`, intercept `event.preventDefault()`, run `uploadInlineImage()`, and insert the `FigureImage` node at the cursor position.
     - **Never allow default Base64 image pasting.**
   - Show a compact progress bar inside the editor header while uploading to R2, and show errors via `useToast()`.

### Step 4: Gemini Auto-Translate Media Shield (`apps/admin-api/src/app/api/admin/translate/route.ts`)
Before serializing `payload` to Gemini:
1. Extract every `<figure data-media-type="image">...</figure>`, `<figure data-media-type="video">...</figure>`, and `<div data-video-embed="true"...></div>` block from `story` / `intro`.
2. Replace each media tag (`<img ...>`, `<video ...></video>`, `<div data-video-embed ...></div>`) with an immutable token `[[MEDIA_0]]`, `[[MEDIA_1]]`, etc. while **leaving `<figcaption>...</figcaption>` visible** so Gemini still translates Vietnamese photo/video captions into English!
3. Instruct Gemini in the system prompt: *"Preserve every `[[MEDIA_N]]` placeholder token verbatim in its exact position."*
4. After receiving Gemini's JSON response, replace each `[[MEDIA_N]]` token back with its exact original HTML tag. If Gemini ever drops a token, append the missing media block safely at the end so zero media is ever lost.

### Step 5: Automatic R2 Orphan Reconciliation (`apps/admin-api/src/lib/media-reconcile.ts`)
Create `extractStorageKeysFromHtml(html: string): string[]`:
- Matches all `data-storage-key="([^"]+)"` and `data-poster-key="([^"]+)"` attributes.
- Also scans `MEDIA_CDN_BASE_URL` prefixes as a fallback.

When `PUT /api/admin/products/[id]` or `PUT /api/admin/tours/[id]` runs:
1. Compute `prevKeys` from the existing DB record's translations (`story` or `intro`) before updating.
2. Compute `nextKeys` from the incoming translations after updating.
3. For any key in `prevKeys` that is no longer in `nextKeys` (and not referenced by any other product/tour), update `prisma.mediaAsset.updateMany({ where: { storageKey: { in: removedKeys } }, data: { status: "ORPHAN" } })`.
4. For any key in `nextKeys`, ensure `status: "ACTIVE"`.
5. When `DELETE` runs on a Product or Tour, mark all its inline `story`/`intro` keys as `ORPHAN`.

### Step 6: Public Security Sanitizer, Server-Side Resolution & Smooth Motion Renderer (`apps/web`)
1. Upgrade `apps/web/src/lib/sanitize-html.ts`:
   - Keep zero external dependencies (fast SSR/Edge execution).
   - Export `sanitizeRichText(input: string, cdnBaseUrl?: string): string`.
   - When `data-storage-key` or `data-poster-key` is present on `<img>` or `<video>`, dynamically resolve the URL against `cdnBaseUrl` (server `process.env.MEDIA_CDN_BASE_URL`) so existing articles never break if the R2 custom domain changes.
   - Allow tags: `p, br, strong, b, em, i, ul, ol, li, h3, h4, figure, figcaption, img, video, div`.
   - Allow ONLY strictly validated attributes per tag:
     - `img`: `src` (MUST match `isAllowedMediaUrl(val, cdnBaseUrl)`), `alt` (escaped), `width` (digits only), `height` (digits only), plus always force `loading="lazy" decoding="async"`.
     - `video`: `src` (MUST match `isAllowedMediaUrl(val, cdnBaseUrl)`), `poster` (optional, MUST match `isAllowedMediaUrl(val, cdnBaseUrl)`), plus always force `controls playsinline preload="none"`.
     - `div`: ONLY allowed when `data-video-embed="true"`, `data-provider` is `"youtube"` or `"vimeo"`, and `data-video-id` passes strict regex (`^[A-Za-z0-9_-]{11}$` for YouTube, `^\d{5,15}$` for Vimeo). Strip all other `<div>` attributes.
     - `figure`: `data-media-type` (`"image"` | `"video"`).
   - `isAllowedMediaUrl(url, cdnBaseUrl)`: returns `true` ONLY if `url` starts with the configured `cdnBaseUrl` (HTTPS) or `/uploads/`. Rejects `javascript:`, `data:`, `vbscript:`, and untrusted third-party domains.
   - Run `sanitizeRichText(raw, process.env.MEDIA_CDN_BASE_URL)` inside `apps/web/src/lib/catalog.ts` on the server so `apps/web` requires **zero new `NEXT_PUBLIC_*` environment variables** on Dokploy.
2. Add lightweight GPU-only animations (`transform` + `opacity`) in `apps/web/src/app/globals.css`:
   - `@keyframes gvFadeScaleIn` (Lightbox & popover entrance, `200ms cubic-bezier(0.16, 1, 0.3, 1)`).
   - `@keyframes gvShimmer` (Subtle loading skeleton while lazy inline images decode).
   - Wrap with `@media (prefers-reduced-motion: reduce)` so motion-sensitive users get instant transitions.
3. Create `apps/web/src/components/RichContentRenderer.tsx`:
   - Splits sanitized HTML cleanly into structured segments (`html` | `image` | `video` | `embed`) so React renders every media block natively with smooth state transitions and **zero `innerHTML` hydration mismatches**:
     - **Inline Images:** Soft shimmer placeholder → smooth `opacity-0 → opacity-100` fade-in on `onLoad` (`duration-300 ease-out`) + subtle hover zoom (`scale-[1.015]`) + floating `ZoomIn` pill → clicking opens a backdrop-blur **Lightbox** (`gvFadeScaleIn`, ESC/backdrop close, caption bar).
     - **YouTube / Vimeo Facades:** 16:9 `rounded-[18px]` card with static thumbnail (`i.ytimg.com/vi/${id}/hqdefault.jpg` for YouTube; branded emerald gradient for Vimeo), soft dark vignette, and a hover-scaling forest-green/gold Play button (`group-hover:scale-110 transition-transform duration-300`). Clicking Play smoothly cross-fades into `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" />` with a subtle spinner until `onLoad` fires (zero white flash).
     - **R2 Short Videos:** Responsive 16:9 `rounded-[18px]` container with auto-generated WebP `poster`, `controls`, `playsInline`, `preload="none"`, and exhibition-styled `<figcaption>`.
   - Full **Light & Dark theme** parity via CSS variables (`--surface`, `--surface-2`, `--line`, `--ink`, `--muted`).
4. Wire `<RichContentRenderer html={...} />` into:
   - `apps/web/src/components/ProductDetailView.tsx` (for `product.story`)
   - `apps/web/src/components/Tour360DetailView.tsx` (for `scene.intro`)

### Step 7: Admin CMS Smooth UI/UX Polish
- **Zero `window.prompt()` dialogs:** Clicking **Nhúng YouTube / Vimeo** opens a smooth animated inline popover right beneath the toolbar (`transition-all duration-200`) with instant URL validation + live thumbnail preview before clicking **Chèn video**.
- **Interactive Drag-and-Drop Overlay:** Dragging an image or `.mp4`/`.webm` over the editor reveals a smooth translucent emerald dropzone (`"Thả ảnh hoặc video MP4 vào đây để chèn"`).
- **Live Upload Progress Pill:** Converting WebP / capturing video poster / uploading to R2 displays an animated progress bar (`0% → 100%`) directly in the toolbar without blocking typing.
- **Inline Node Controls:** Each inserted image/video inside Tiptap renders via a clean `ReactNodeViewRenderer` card with inline caption input, subtle `#105000` active ring, and a smooth hover Delete (`Trash2`) button.

---

## 5. Security Rules & Common Pitfalls

| Pitfall / Threat | Mandatory Mitigation |
| :--- | :--- |
| **XSS via `<img onerror=...>` or `src="javascript:..."`** | `sanitizeRichText()` NEVER passes through raw attributes; it reconstructs every allowed tag from a strict attribute allowlist and validates URLs against `MEDIA_CDN_BASE_URL`. |
| **Admin pasting screenshots as 3 MB Base64 strings** | Intercept `handlePaste` & `handleDrop` in Tiptap; also reject any `<img src="data:...">` in both the server API and public sanitizer. |
| **Eager YouTube `<iframe>` hurting mobile Lighthouse** | Never save or render eager `<iframe>` tags. Always store `[data-video-embed]` and mount `<iframe>` strictly on click. |
| **Huge uncompressed 500 MB MOV/MP4 uploads** | Enforce `50 MB` limit both client-side (instant Toast feedback) and server-side in `/api/admin/upload/presign` (ContentLength-locked presigned PUT). |
| **Gemini breaking R2 URLs during VI → EN translate** | Always tokenize media tags into `[[MEDIA_N]]` before calling Gemini and restore them after. |
| **Orphaned images/videos piling up in R2** | Always register inline uploads in `MediaAsset` and reconcile `ACTIVE` ↔ `ORPHAN` on every Product/Tour `PUT` and `DELETE`. |
| **iOS Safari fullscreen hijacking on `<video>`** | Always include `playsInline` on `<video>` tags so videos play smoothly inline on iPhone/iPad without forcing abrupt fullscreen transitions. |

---

## 6. Local & Production Verification Checklist

1. **Database & Typecheck / Build:**
   - [ ] Run `pnpm --filter @greenexpo/db db:generate`
   - [ ] Run `pnpm db:push` (local & production `admin-api` container) to add `MediaKind.VIDEO`
   - [ ] Run `pnpm typecheck` and `pnpm build` — zero errors across all 3 runtimes (`web`, `admin-api`, `media-worker`)
2. **Admin CMS Studio (`admin.canthogreenexpo.com`):**
   - [ ] In Product editor (`story`) and Tour 360° editor (`intro`): insert an image via button, drag-and-drop, and `Ctrl+V` paste → verify automatic WebP conversion & R2 upload (zero `data:image` in HTML).
   - [ ] Upload a short `.mp4` (`< 50 MB`) → verify WebP poster auto-captures and `<video>` preview plays smoothly.
   - [ ] Attempt to upload a file `> 50 MB` → verify clear Toast error without hitting server RAM.
   - [ ] Insert a YouTube URL (standard + Shorts) and a Vimeo URL → verify preview card renders cleanly.
   - [ ] Click **"Tự động dịch VI → EN (Gemini)"** → verify English text and `<figcaption>` are translated while all R2 image/video URLs and YouTube/Vimeo embeds remain 100% intact.
   - [ ] Remove an inline image and click Save → verify the removed key flips to `ORPHAN` in **Kho Media R2**.
3. **Public Web (`canthogreenexpo.com`):**
   - [ ] Open Product detail & Tour 360° detail on Mobile, Desktop, and Foldable viewport → verify zero layout shift (CLS), lazy image loading, and working click-to-zoom Lightbox.
   - [ ] Open Network tab before clicking Play on YouTube embed & R2 MP4 video → verify **0 bytes** of YouTube iframe JS and **0 bytes** of MP4 video downloaded on initial page load.
   - [ ] Click Play on both YouTube facade and R2 MP4 video → verify smooth playback with `playsInline` on mobile.
   - [ ] Security check: attempt to inject `<img src="https://evil.com/x.png" onerror="alert(1)">` or `<iframe src="https://evil.com">` → verify sanitizer strips them completely.
