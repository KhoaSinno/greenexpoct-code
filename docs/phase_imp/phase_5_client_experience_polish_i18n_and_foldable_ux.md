# Phase 5 — Public Client Exhibition Polish, 100% Bilingual i18n, Foldable/iPad UX & Event Readiness

> **Module Scope:** Complete polish of `apps/web` (`https://canthogreenexpo.com`, Port `3000`)  
> **Audience:** Junior / Fresher Full-Stack Developers & QA Engineers  
> **Dependencies:** Phase 3 (`apps/web` base runtime), Phase 4 (Admin CMS pre-rendered MP3 audio, R2 KTX2/Meshopt models, and `?lang=` standee QR codes).

---

## 1. Module Goal & User Experience Architecture

Phase 3 launched the public runtime with Redis caching and homepage VI/EN switching. Phase 5 closes every remaining client-side gap so **both Vietnamese and international diplomatic guests** get a seamless, ultra-sharp, zero-jargon experience on **any device** (iPhone, Android, Samsung Galaxy Z Fold cover & unfolded, iPad Portrait/Landscape, and Desktop)—even during a 5,000-user QR scan spike.

```mermaid
flowchart TB
    Scan["Visitor Scans Standee QR (?lang=en or ?lang=vi)"] --> Proxy["apps/web Middleware/Proxy<br/>Captures ?lang= -> Sets ctge_locale cookie"]
    Proxy --> Page["Server Component (Home / Product / Tour 360°)"]
    Page --> Cache["React.cache() + Redis Singleflight (ctge:catalog:*)"]
    Cache --> UI["100% Localized UI Copy + DB Translations (VI / EN)"]
    UI --> Audio["EdgeTtsPlayer<br/>1. Static R2 MP3 (0ms CDN)<br/>2. Rate-limited /api/tts (vi-VN / en-US)<br/>3. Browser SpeechSynthesis"]
    UI --> Viewer["ModelViewerModal (<model-viewer> v4.0.0)<br/>KTX2 UASTC + Meshopt + WebXR / Quick Look"]
    UI --> Layout["Multi-Device Responsive Layout<br/>344px Fold Cover · Dual-Screen Hinge Split · iPad · Desktop"]
```

---

## 2. Exact Directory & File Map (Files to Create / Upgrade)

```text
apps/web/src/
├── proxy.ts                              # NEW: Captures ?lang=vi|en query param from printed QR standees & sets ctge_locale cookie
├── lib/
│   ├── i18n.ts                           # UPGRADE: Accept optional searchParams.lang override alongside cookie & Accept-Language
│   └── ui-copy.ts                        # UPGRADE: Expand dictionary to 100% coverage (ProductDetail, TourDetail, Footer, Modal, TTS, QR, Categories)
├── app/
│   ├── layout.tsx                        # UPGRADE: Add <link rel="preconnect"> to MEDIA_CDN_BASE_URL + dynamic lang attribute + OpenGraph defaults
│   ├── page.tsx                          # UPGRADE: Pass locale to Footer and read searchParams.lang
│   ├── san-pham/[slug]/page.tsx          # UPGRADE: Fetch relatedProducts from DB by locale (remove static PRODUCTS leak), rich OpenGraph metadata
│   └── trai-nghiem-360/[id]/page.tsx     # UPGRADE: Pass locale to Tour360DetailView & Footer, rich OpenGraph metadata
└── components/
    ├── ProductsSection.tsx               # UPGRADE: Localize category filter pills, search placeholder, empty state, card buttons
    ├── ProductDetailView.tsx             # UPGRADE: 100% localized UI, DB-driven relatedProducts, .gv-fold-split hinge layout, Share/Copy button
    ├── Tour360DetailView.tsx             # UPGRADE: 100% localized UI, .gv-fold-split hinge layout, touch-gesture guard for mobile scroll
    ├── ModelViewerModal.tsx              # UPGRADE: 100% localized UI (AR guidance, loading text, buttons), progressive HD indicator
    ├── EdgeTtsPlayer.tsx                 # UPGRADE: Auto-select VI/EN voices, prioritize pre-rendered R2 MP3 URL, localized controls
    ├── QrCodeCard.tsx                    # UPGRADE: Embed ?lang=<locale> in generated QR URL + localized captions
    └── Footer.tsx                        # UPGRADE: 100% localized columns, event info, links, copyright
```

---

## 3. Step-by-Step Implementation Guide

### Step 1: Standee QR Language Locking (`src/proxy.ts` & `src/lib/i18n.ts`)
When an international delegate scans an English exhibition standee (`https://canthogreenexpo.com/san-pham/tuong-rong-ngoc-my-nghe-cuu-long?lang=en`), the page must open in English immediately AND remember English as they browse other booths:
1. Create `apps/web/src/proxy.ts` (Next.js 16 convention):
   - Inspect `request.nextUrl.searchParams.get("lang")`.
   - If it is `"vi"` or `"en"`, attach `Set-Cookie: ctge_locale=<lang>; Path=/; Max-Age=31536000; SameSite=Lax` onto `NextResponse.next()` (and pass a request header `x-ctge-locale` so the very first SSR render uses it immediately).
2. Update `getRequestLocale(explicit)` in `src/lib/i18n.ts` to read `explicit ?? headerStore.get("x-ctge-locale") ?? cookieStore.get("ctge_locale")?.value`.

### Step 2: 100% Bilingual UI Dictionary (`src/lib/ui-copy.ts`)
Expand `UI_COPY.vi` and `UI_COPY.en` to eliminate **every** remaining hardcoded Vietnamese string in `apps/web`:
- **`categories`:** `all`, `agri`, `eco`, `craft`, `heritage` labels in both VI and EN.
- **`productDetail`:** Back button, breadcrumb, verified badge, *"Xem 3D"* / *"View in 3D"*, *"Xem AR"* / *"View in AR"*, origin, producer, certification, traceability section title, related exhibits heading, share/copy link toast.
- **`tourDetail`:** Back button, previous/next zone navigation, fullscreen/reload, story accordion (*"Đọc thêm"* / *"Read more"*), hotspot step list, linked 3D exhibits heading.
- **`viewerModal`:** Modal badges (*"3D Model Viewer"* / *"AR Mode (Android & iOS)"*), loading indicator, *"Open AR on Mobile"*, desktop QR guidance note, drag/pinch instructions, Close button.
- **`tts`:** Play / Pause / Resume / Replay labels, voice selector (*"Nữ miền Nam"* / *"Nam"* for VI; *"English (Female)"* for EN), status label (*"Thuyết minh"* / *"Audio Guide"*).
- **`footer`:** Brand tagline, description, Visit Info (*"Event Dates"*, *"Venue"*, *"Opening Hours"*), Quick Links, Organizer line.

### Step 3: Fix Static Data Leak in `ProductDetailView.tsx`
Currently `ProductDetailView.tsx` imports static `PRODUCTS` to compute `relatedProducts`—meaning an English visitor on a product detail page sees Vietnamese fallback cards at the bottom!
1. In `apps/web/src/app/san-pham/[slug]/page.tsx`, fetch `[product, allProducts]` in parallel via `Promise.all([getPublishedProductBySlug(slug, locale), getPublishedProducts(locale)])`.
2. Pass `relatedProducts={allProducts.filter((p) => p.slug !== product.slug).slice(0, 3)}` and `locale={locale}` as props to `ProductDetailView`.
3. Remove the static `PRODUCTS` import from `ProductDetailView.tsx`.

### Step 4: Upgrade `EdgeTtsPlayer.tsx` for Bilingual & High-Traffic Audio
1. Accept `locale: Locale` and `preRenderedAudioUrl?: string` (from `product.ttsAudioUrl` / `scene.ttsAudioUrl`).
2. **Playback Priority Order (Critical for 5,000 QR Users):**
   - **Priority 1 (Zero Server Load):** If `preRenderedAudioUrl` exists and `voice` matches the active locale's default voice (`vi-VN-HoaiMyNeural` for `vi`, `en-US-AriaNeural` for `en` — fix the current hardcoded `vi-VN-HoaiMyNeural`-only check!), play `<audio src={preRenderedAudioUrl}>` directly from CDN edge.
   - **Priority 2 (Runtime Fallback):** Call `POST /api/tts` with `{ text: script, voice: locale === "en" ? "en-US-AriaNeural" : selectedViVoice }`.
   - **Priority 3 (Offline Fallback):** Browser `window.speechSynthesis` with `utterance.lang = locale === "en" ? "en-US" : "vi-VN"`.
3. Ensure clicking `VI | EN` stops any currently playing audio cleanly (`audioRef.current.pause()`) so Vietnamese audio doesn't keep playing on an English page.

### Step 5: Multi-Device Foldable & iPad Layout Integration
Apply the CSS primitives already defined in `apps/web/src/app/globals.css`:
1. **`ProductDetailView.tsx`:**
   - Add `gv-fold-split` to the primary detail container, `gv-fold-left` to the 3D/Media stage column, and `gv-fold-right` to the Story/Traceability/Audio column so unfolded Samsung Galaxy Z Fold displays place the 3D artifact cleanly on the left screen and narration/details on the right screen without crossing the center hinge.
   - On iPad (`md:grid-cols-12`), use a balanced `md:col-span-5` (sticky media + 3D/AR CTAs) + `md:col-span-7` (details) layout.
2. **`Tour360DetailView.tsx`:**
   - Apply `gv-fold-split` so the 360° viewport stays pinned on the left fold pane while hotspot guide & linked 3D products scroll independently on the right pane.
   - Add a **Touch-Scroll Guard** overlay toggle on mobile (`< 768px`) so users scrolling down the page don't get trapped inside the 360° iframe, with a clear tap-to-explore button (*"Chạm để xoay 360°"* / *"Tap to explore 360°"*).
3. **`ProductsSection.tsx`:**
   - Wrap the product grid in `gv-adaptive-container` so cards adapt fluidly from 1 column (Z Fold cover `344px`), 2 columns (iPad portrait & Z Fold unfolded), to 4 columns (Desktop `xl+`).

### Step 6: Performance, CDN Preconnect & Social Sharing (OpenGraph)
1. **CDN Preconnect (`apps/web/src/app/layout.tsx`):**
   - When `process.env.MEDIA_CDN_BASE_URL` is set, emit `<link rel="preconnect" href={cdnOrigin} crossOrigin="anonymous" />` and `<link rel="dns-prefetch" href={cdnOrigin} />` in `<head>` to shave `100–250ms` off first 3D/MP3 TLS handshake.
   - Set `<html lang={locale}>` dynamically for accessibility and screen readers.
2. **Rich OpenGraph Metadata (`san-pham/[slug]/page.tsx` & `trai-nghiem-360/[id]/page.tsx`):**
   - Populate `openGraph: { title, description, images: [{ url: product.image, width: 1200, height: 900 }], locale: locale === "en" ? "en_US" : "vi_VN" }` so sharing exhibition links on Zalo, WhatsApp, LinkedIn, or diplomatic press releases renders crisp studio previews.

---

## 4. Strict Copy & UX Rules (Non-Negotiable)

- **Zero Technical Jargon on Public Pages:** Audit every `UI_COPY` string in both VI and EN to ensure none of these appear: `GLB`, `USDZ`, `PBR`, `KTX2`, `Meshopt`, `Edge TTS`, `CMS`, `DEMO`, `HDR`, `MB`, `triangles`, `node`, `hotspot`, `/admin`.
- **Zero External Province Names:** Keep all copy themed exclusively to **CANTHO GREEN EXPO 2027** and the Mekong Delta.
- **Self-Hosted Fonts Only:** Keep `@fontsource/inter-tight`, `@fontsource/barlow-condensed`, and `@fontsource/jetbrains-mono`—never reintroduce `next/font/google`.

---

## 5. Verification & QA Checklist

```powershell
# 1. Typecheck & build apps/web
pnpm --filter @greenexpo/web typecheck
pnpm --filter @greenexpo/web build

# 2. Verify live ?lang=en standee QR flow & zero jargon
curl.exe -sI "https://canthogreenexpo.com/san-pham/chau-cay-kieng-sinh-thai-phong-dien?lang=en" | Select-String "Set-Cookie|HTTP"
```

**Device & Functional Acceptance Criteria:**
- [ ] Scanning/visiting `...?lang=en` sets `ctge_locale=en` cookie and renders 100% English across Header, Product/Tour Detail, Related Exhibits, ModelViewerModal, Audio Guide, QR Card, and Footer (zero stray Vietnamese text).
- [ ] Audio Guide plays pre-rendered R2 MP3 in `< 300ms` when available, and switches cleanly between Vietnamese and English voices when toggling `VI | EN`.
- [ ] **Samsung Galaxy Z Fold (344px cover):** Zero horizontal scrollbar, readable buttons, clean header wrapping.
- [ ] **Samsung Galaxy Z Fold (unfolded dual-screen) & iPad:** 3D/360° stage and details split cleanly without elements straddling the fold hinge.
- [ ] **iPhone Safari & Android Chrome:** `<model-viewer>` opens AR Quick Look / Scene Viewer cleanly with `100dvh` bottom safe-area clearance.
- [ ] Lighthouse Mobile audit on `https://canthogreenexpo.com` achieves **Performance ≥ 90**, **Accessibility ≥ 95**, **Best Practices ≥ 95**, **SEO ≥ 95**.
