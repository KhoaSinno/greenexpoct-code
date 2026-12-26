# Phase 4 — Public Exhibition Web (High-Traffic, Bilingual VI/EN & Multi-Device Responsive)

> **Runtime:** `apps/web` (`@greenexpo/web`)  
> **Production Domain:** `https://canthogreenexpo.com` & `https://www.canthogreenexpo.com` (Container Port `3000`)  
> **Standards Applied:** `vercel-react-best-practices`, preserved CANTHO GREEN EXPO 2027 design system (`#FAF4EE` cream, `#105000`/`#002A15` forest green, `#FFCF82` gold, Light/Dark mode).

---

## 1. High-Traffic QR Spike Architecture

Designed for 1,000–5,000 simultaneous domestic and international visitors scanning QR codes:

- **Zero Admin Attack Surface:** Contains no `/admin/*` pages, no `JWT_SECRET`, and no R2 write credentials. Visiting `https://canthogreenexpo.com/admin` returns HTTP `404`.
- **Two-Layer Caching (`src/lib/catalog.ts`):**
  1. Per-request deduplication via `React.cache()`.
  2. Cross-request Redis cache (`ctge:catalog:*`, TTL `300s`) protected by `getCachedWithLock()` singleflight lock so cache expiry never causes a PostgreSQL thundering herd.
- **Least-Privilege Read-Only DB Access:** Queries PostgreSQL via `prismaReadOnly` with graceful static fallback (`src/data/products.ts` & `src/data/site.ts`) if DB is temporarily unreachable.
- **Instant Cache Invalidation:** Exposes `POST /api/internal/revalidate` guarded by `REVALIDATE_SECRET` for immediate updates when admins publish changes.
- **Rate-Limited Runtime TTS Fallback (`POST /api/tts`):** Protected by Redis distributed rate limit (25 req/min/IP) for items without pre-rendered static MP3 audio.

---

## 2. Bilingual VI/EN Support for International Delegates

- **Automatic Language Detection (`src/lib/i18n.ts`):**
  - Reads `ctge_locale` cookie first; if unset, inspects `Accept-Language` header so international guests scanning QR codes on English/foreign devices immediately see the English exhibition.
- **Interactive Switcher (`src/components/LocaleSwitcher.tsx`):**
  - `VI | EN` toggle in the sticky `Header` posts to `POST /api/locale` (sets 1-year cookie) and calls `router.refresh()`.
- **Full Translation Coverage:**
  - Static UI chrome translated via `src/lib/ui-copy.ts` (`Header`, `HeroBanner`, `StatsStrip`, `Tour360Section`, `ProductsSection`).
  - Dynamic exhibition data (8 products + 4 360° zones) fetched by active `locale` from `ProductTranslation` and `TourSceneTranslation`.

---

## 3. High-Fidelity 3D/AR & 360° Delivery

- **3D/AR Viewer (`src/components/ModelViewerModal.tsx`):**
  - Upgraded to Google **`<model-viewer>` v4.0.0** (supports Meshopt & KTX2 UASTC GPU-native textures).
  - Lazy-loads viewer script only when opened; displays lightweight WebP studio poster first; supports WebXR, Android Scene Viewer, and iOS AR Quick Look.
- **Permissions-Policy (`next.config.ts`):**
  - Explicitly preserves `camera=(self), microphone=(self), xr-spatial-tracking=*, gyroscope=*, accelerometer=*` for 360° gyroscopes and mobile AR.
  - Uses `Strict-Transport-Security: max-age=31536000` (without `includeSubDomains` so subdomain SSL provisioning is never blocked).

---

## 4. Multi-Device Responsive Engineering (`src/app/globals.css`)

- **Ultra-Narrow Foldable Cover Screens (Samsung Galaxy Z Fold `320px–360px`):** Fluid typography scaling and tightened `.gv-wrap` horizontal padding (`12px`) to eliminate horizontal overflow.
- **Foldable Dual-Screen Unfolded (`@media (horizontal-viewport-segments: 2)`):** Hinge-aware `.gv-fold-split` grid using CSS `env(viewport-segment-width ...)` so 3D/360° stages stay on the left display and details/narration flow on the right display without crossing the fold hinge.
- **iPad Portrait/Landscape & Adaptive Cards:** `.gv-adaptive-container` (`container-type: inline-size`) for container-query responsiveness.
- **Mobile Viewport Stability:** `@supports (height: 100dvh)` and `padding-bottom: env(safe-area-inset-bottom, 0px)` so Safari/Chrome mobile address bars and home indicators never clip AR triggers.
