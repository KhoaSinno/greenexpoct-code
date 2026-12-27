# Phase 6 — CMS UX Polish, Auto-WebP Image Pipeline, Lightweight Rich Text Editor & Resilient TTS Worker Fix

> **Module Scope:** `apps/admin-api` (UI/UX decluttering, Auto-WebP uploader, Thumbnail Previews, Smart Auto-Slug, Tiptap Rich Text Editor for Products & 360° Tours) + `apps/media-worker` (Resilient `RENDER_TTS` fix with Google MP3 fallback) + `apps/web` (Safe sanitized HTML rendering for formatted stories)  
> **Audience:** Junior / Fresher Full-Stack Developers & AI Agents  
> **Dependencies:** Phase 2 (`media-worker`), Phase 4 (`admin-api` CMS Studio), Phase 5 (`apps/web`).

---

## 1. Module Goal & Root-Cause Summary

Live production testing of Phase 4 on `https://admin.canthogreenexpo.com` surfaced **five high-impact UX & reliability improvements** needed before handing the CMS over to non-technical exhibition staff:

1. **Bug Fix — `RENDER_TTS` Failing & Unplayable `0:00` Audio:**
   - **Observed Error:** `Stream closed before the synthesis completed (no turn.end received). The audio is likely truncated.`
   - **Root Cause:** `apps/media-worker/src/processors/render-tts.ts` relied solely on `msedge-tts`, whose WebSocket endpoint frequently drops connections from VPS datacenter IPs. Meanwhile, the `<audio>` element in the CMS needed `preload="metadata"` + React `key` re-mounting after job completion.
   - **Fix:** Port the proven **5-minute Edge TTS circuit breaker + chunked Google TTS MP3 fallback (`tl=vi` / `tl=en`)** into `apps/media-worker/src/processors/render-tts.ts` so `RENDER_TTS` succeeds 100% reliably on VPS and outputs valid playable MP3s to Cloudflare R2.
2. **Visual Decluttering (Cleaner, Executive-Grade Admin UI):**
   - Remove redundant `(VI)` / `(EN)` suffixes from every form field label (the active `BilingualTabs` pill already makes the active language obvious).
   - Remove verbose instructional subtitles across headers and cards (e.g., *"Nhập Tiếng Việt → bấm Tự động dịch..."*, *"Đẩy vào Media Worker..."*, enum codes like `(PUBLISHED)`, `(agri)`).
3. **Thumbnail Preview + Automatic Client-Side WebP Conversion:**
   - Rename `"Ảnh đại diện (WebP / JPG / PNG)"` cleanly to **`"Ảnh đại diện"`**.
   - Display a crisp **thumbnail preview** directly inside the uploader card for both Products and 360° Tours.
   - Automatically convert any uploaded JPG/PNG/BMP/HEIC-compatible image into optimized **`.webp`** (`quality: 0.90`, max dimension `1600px`) in the browser using native `createImageBitmap` + `<canvas>.toBlob("image/webp")` before `PUT` to Cloudflare R2 (**zero server CPU/RAM cost, zero extra npm packages**).
4. **Smart Automation (Auto-Slug, Auto-Traceability Code & Auto-Zone Number):**
   - Automatically derive `slug` in real time from the Vietnamese title on new items (with a subtle *"Chỉnh sửa"* lock toggle so admins rarely touch it).
   - Auto-suggest next `sortOrder`, `traceabilityCode` (`CTGE-2027-0X`), and Tour `number` (`05`, `06`...) when creating new items.
5. **Lightweight Rich Text Editor (`Tiptap`) for Long-Form Content:**
   - Replace raw `<textarea>` fields for Product `story` and Tour `intro` / `storyLead` with a lightweight **Tiptap (`@tiptap/react` + `@tiptap/starter-kit`)** editor (~45 KB gzipped, admin-only bundle, handles Word/Google Docs paste cleanly) offering essential formatting: **Bold**, **Italic**, **Bullet List**, **Ordered List**, **Heading**, **Undo / Redo**, and **Clear Formatting**.
   - Safely sanitize and render formatted HTML on `apps/web` (`ProductDetailView` & `Tour360DetailView`) using a strict tag allowlist (`p, br, strong, b, em, i, ul, ol, li, h3, h4`) to prevent XSS.

```mermaid
flowchart LR
    Admin["Admin CMS Form (Product / Tour 360°)"] --> WebP["Client-Side Canvas WebP Converter<br/>JPG/PNG -> .webp (Q90, <=1600px)"]
    WebP -->|"Direct PUT"| R2["Cloudflare R2 (public/images/...)"]
    Admin --> Tiptap["Lightweight RichTextEditor (Tiptap)<br/>Bold · Italic · Lists · Headings · Undo"]
    Admin -->|"RENDER_TTS Job"| Worker["apps/media-worker (render-tts.ts)"]
    Worker -->|"1. Try msedge-tts (5m circuit breaker)"| Edge["Edge TTS"]
    Edge -.->|"On drop / timeout"| Google["2. Chunked Google TTS MP3 (vi / en)"]
    Worker -->|"Upload valid MP3"| R2
    R2 -->|"Playable audio + WebP"| Web["apps/web (Sanitized HTML + Fast CDN)"]
```

---

## 2. Exact Directory & File Map

```text
apps/
├── media-worker/src/processors/
│   └── render-tts.ts                     # UPGRADE: Edge TTS + 5m circuit breaker + chunked Google TTS MP3 fallback (VI & EN)
├── admin-api/
│   ├── package.json                      # ADD: @tiptap/react, @tiptap/pm, @tiptap/starter-kit
│   └── src/
│       ├── lib/
│       │   └── image-to-webp.ts          # NEW: Browser Canvas API auto-converter (JPG/PNG -> .webp <=1600px, Q0.90)
│       ├── components/
│       │   ├── DirectR2Uploader.tsx      # UPGRADE: Optional autoWebp prop + inline thumbnail preview + clean minimal UI
│       │   ├── RichTextEditor.tsx        # NEW: Lightweight Tiptap editor (Bold, Italic, Lists, Heading, Undo/Redo)
│       │   ├── ProductEditorForm.tsx     # UPGRADE: Decluttered labels, auto-slug lock, WebP preview, RichTextEditor, fixed <audio>
│       │   └── TourEditorForm.tsx        # UPGRADE: Same clean UX, auto-slug, WebP preview, RichTextEditor, fixed <audio>
│       └── app/
│           ├── page.tsx                  # UPGRADE: Remove verbose subtitles
│           ├── products/page.tsx         # UPGRADE: Remove verbose subtitles, clean status badges
│           ├── tours/page.tsx            # UPGRADE: Remove verbose subtitles, clean status badges
│           ├── jobs/page.tsx             # UPGRADE: Clean minimal header
│           ├── media/page.tsx            # UPGRADE: Clean minimal header
│           └── users/page.tsx            # UPGRADE: Clean minimal header
└── web/src/
    ├── lib/
    │   └── sanitize-html.ts              # NEW: Zero-dependency strict allowlist HTML sanitizer (blocks scripts/attrs)
    └── components/
        ├── ProductDetailView.tsx         # UPGRADE: Safely render rich-text story HTML (backwards-compatible with plain text)
        └── Tour360DetailView.tsx         # UPGRADE: Safely render rich-text intro HTML (backwards-compatible with plain text)
```

---

## 3. Step-by-Step Implementation Guide

### Step 1: Fix `RENDER_TTS` Reliability in `apps/media-worker/src/processors/render-tts.ts`
1. Maintain a module-level `edgeCircuitOpenUntil` timestamp (`5 * 60 * 1000` ms cooldown).
2. Attempt `msedge-tts` with an `8s` hard timeout only when `Date.now() > edgeCircuitOpenUntil`.
3. If `msedge-tts` fails (e.g., `no turn.end received`, WebSocket 403/503, or empty buffer), open the 5-minute circuit breaker and immediately fall back to **`synthesizeViaGoogleTtsFallback(text, locale)`**:
   - Split text on sentence boundaries into chunks `<= 175` chars.
   - Fetch `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${locale}&q=${encodeURIComponent(chunk)}` in parallel with `AbortSignal.timeout(8000)`.
   - Concatenate valid MP3 buffers and verify `byteLength >= 512`.
4. Upload with `ContentType: "audio/mpeg"` and `CacheControl: "public, max-age=31536000, immutable"`.
5. Return `{ storageKey, publicUrl: resolveMediaUrl(storageKey), sizeBytes, engine }` in `resultJson`.

### Step 2: Client-Side Auto-WebP Converter (`apps/admin-api/src/lib/image-to-webp.ts`)
1. Export `async function convertImageToWebp(file: File, maxDimension = 1600, quality = 0.9): Promise<File>`:
   - If `file.type === "image/webp"` and `file.size < 400 * 1024`, return `file` unchanged.
   - Decode via `createImageBitmap(file)` (fallback to `new Image()` + `URL.createObjectURL`).
   - Compute aspect-ratio-preserving target dimensions capped at `maxDimension`.
   - Draw onto an offscreen `<canvas>` and call `canvas.toBlob(cb, "image/webp", quality)`.
   - Rename output file to `<basename>.webp` and return `new File([blob], webpName, { type: "image/webp" })`.
   - If browser canvas conversion fails for any reason, fall back cleanly to the original file.

### Step 3: Upgrade `DirectR2Uploader.tsx` (Thumbnail Preview + `autoWebp`)
- Add optional props: `autoWebp?: boolean`, `previewUrl?: string`.
- When `autoWebp` is `true` and `purpose === "image"`, run `convertImageToWebp(file)` before calling `/api/admin/upload/presign` (so presign receives `.webp` and exact converted `sizeBytes`).
- When `previewUrl` is provided, render a compact `56×56px` rounded thumbnail preview (`object-cover border border-[#eadfd1]`) beside the label & upload button.
- Remove verbose helper text by default; keep button text clean: `"Tải ảnh lên"` / `"Chọn file"`.

### Step 4: Build Lightweight `RichTextEditor.tsx` (`Tiptap`)
1. Install `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit` in `apps/admin-api`.
2. Initialize `useEditor({ extensions: [StarterKit], content: value, immediatelyRender: false, onUpdate: ({ editor }) => onChange(editor.getHTML()) })`.
3. Sync external value changes (critical when **Gemini Auto-Translate** or switching `VI | EN` tabs updates the field!):
   ```ts
   useEffect(() => {
     if (editor && value !== editor.getHTML()) {
       editor.commands.setContent(value || "", { emitUpdate: false });
     }
   }, [editor, value]);
   ```
4. Minimal toolbar: **B** (Bold), *I* (Italic), **H3** (Subheading), Bullet List, Numbered List, Undo, Redo, Clear Formatting.

### Step 5: Declutter `ProductEditorForm.tsx`, `TourEditorForm.tsx` & List Pages
1. **Strip all `(VI)` / `(EN)` suffixes** from field labels (`Tên sản phẩm *`, `Nhãn phân khu`, `Xuất xứ`, `Mô tả ngắn *`, `Câu chuyện sản phẩm *`, `Kịch bản thuyết minh`, etc.).
2. **Strip verbose module descriptions** from page headers and upload cards.
3. **Human-friendly select labels:** `Bản nháp` / `Công khai`; `Nông nghiệp xanh`, `Sinh thái & Làng hoa`, `Trà đạo & Mỹ nghệ`, `Di sản Tây Đô`.
4. **Smart Auto-Slug:**
   - On new items, `slug` stays auto-synced with `slugifyVietnamese(vi.name)` (or `vi.title` for Tours) until the admin explicitly clicks *"Sửa slug"* to unlock manual editing.
5. **Playable Audio Preview:**
   - Render `<audio key={current.ttsAudioKey} controls preload="metadata" className="w-full h-10" src={resolvePreviewUrl(current.ttsAudioKey, cdnBaseUrl)} />` and show a small badge confirming when audio is ready on R2.

### Step 6: Safe Rich-Text Rendering in `apps/web`
- Create `apps/web/src/lib/sanitize-html.ts` that strips all tags except `p, br, strong, b, em, i, ul, ol, li, h3, h4` and strips **all** HTML attributes (`onclick`, `style`, `href`, etc.) so stored XSS is mathematically impossible.
- In `ProductDetailView.tsx` (`product.story`) and `Tour360DetailView.tsx` (`scene.intro`): if content contains HTML tags (`/<[a-z][\s\S]*>/i`), render via `dangerouslySetInnerHTML={{ __html: sanitizeRichText(text) }}` with clean Tailwind typography (`space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-bold`); otherwise render as plain `<p>`.

---

## 4. Security Rules & Common Pitfalls

| Pitfall | Risk | Mandatory Safeguard |
| :--- | :--- | :--- |
| Tiptap SSR hydration mismatch in Next.js 16 | Runtime hydration error on page load | Always pass `immediatelyRender: false` to `useEditor()` |
| Tiptap not updating when clicking `VI ↔ EN` or Gemini Auto-Translate | English tab shows stale Vietnamese text | Sync `editor.commands.setContent(value, { emitUpdate: false })` inside `useEffect([editor, value])` |
| Rendering un-sanitized HTML on `apps/web` | Stored XSS on public exhibition domain | Strip all tags outside `p,br,strong,b,em,i,ul,ol,li,h3,h4` and strip all attributes in `sanitizeRichText()` |
| `media-worker` not redeployed on Dokploy after TTS fix | `RENDER_TTS` keeps failing with old code | After pushing Phase 6, deploy **all 3 services** (`fe`, `admin-api`, `media-worker`) on Dokploy |

---

## 5. Verification Checklist

```powershell
pnpm install
pnpm typecheck
pnpm build
```

**Acceptance Criteria:**
- [ ] Zero `(VI)`/`(EN)` label suffixes and zero verbose instructional subtitles across Admin CMS forms and list pages.
- [ ] Uploading a `.jpg` or `.png` into `"Ảnh đại diện"` automatically converts to `.webp` (verify Network tab `PUT` ends in `.webp`) and immediately renders the small thumbnail preview.
- [ ] Typing Vietnamese product/tour title auto-generates `slug` seamlessly without manual typing.
- [ ] `RichTextEditor` formats Bold/Italic/Lists cleanly, switches cleanly between `VI` and `EN` tabs, updates cleanly after **Gemini Auto-Translate**, and renders formatted text safely on `apps/web`.
- [ ] Clicking **"Tạo MP3 thuyết minh"** completes `DONE (100%)` in `media-worker` with zero `no turn.end received` errors, and the `<audio>` player displays real duration (e.g. `0:14`) and plays smoothly.
