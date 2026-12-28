# Phase 8: Bilingual Editorial Newsroom, Dynamic Categories & SEO / AI-SEO Engine

> **Status:** Planned (Approved Architecture)
> **Scope:** `@greenexpo/db`, `@greenexpo/contracts`, `apps/admin-api`, `apps/web`
> **Design Philosophy:** Clean, authoritative **Vietnamese Major Newspaper** layout (big lead cover story + secondary side list + per-category editorial blocks, **zero ad/sponsor banner slots**) harmonized with the **CANTHO GREEN EXPO 2027** palette (Light & Dark modes), bilingual `VI` / `EN`, engineered from day one for **Google Search, Google News/Discover, and AI Search (AI Overviews, ChatGPT, Perplexity)**.

---

## 1. Module Goal & Architecture Diagram

### Goal
Build a full-featured, high-traffic editorial news platform integrated natively into `canthogreenexpo.com` and `admin.canthogreenexpo.com` that:
1. **Serves Government & Exhibition Stakeholders:** Supports dynamic bilingual categories seeded with 6 core editorial tracks (*Chính sách & Nông nghiệp*, *Đổi mới Sáng tạo*, *Sản phẩm Doanh nghiệp*, *Du lịch & Văn hóa*, *Sự kiện Triển lãm*, and *Dịch vụ & Đối tác*).
2. **Drives Long-Term Organic SEO & AI-SEO Growth:** Ships dynamic `sitemap.xml`, AI-crawler-aware `robots.txt`, `/llms.txt`, `NewsArticle` + `BreadcrumbList` JSON-LD, OpenGraph 1200×630 cards, custom per-article SEO Title / Meta Description, and cross-linking from articles straight into 3D Products (`/san-pham/[slug]`) and 360° Tours (`/trai-nghiem-360/[id]`).
3. **Maintains High-Traffic Fault Tolerance:** All news pages are server-rendered (SSR) with Redis anti-stampede locking (`getCachedWithLock`). Article views are counted in Redis (`INCR`) rather than issuing a Postgres `UPDATE` per page load.
4. **Reuses Phase 4–7 Studio Tooling:** Admin editors get the exact same smooth experience: auto-slug, client-side WebP cover conversion, `RichTextEditor` (inline WebP images, R2 MP4 ≤ 50 MB, YouTube/Vimeo embeds), 1-click **Gemini VI → EN auto-translate** with `[[MEDIA_N]]` protection, quick `Xuất bản` ↔ `Nháp` toggle, Toast notifications, and automatic R2 `ORPHAN` reconciliation.

### Architecture Flow

```mermaid
flowchart TB
    subgraph AdminCMS["apps/admin-api (admin.canthogreenexpo.com)"]
        CATAPI["/api/admin/news-categories"]
        NEWSAPI["/api/admin/news & /api/admin/news/[id]"]
        TRANS["/api/admin/translate<br/>(NewsArticle + [[MEDIA_N]] Shield)"]
        RECON["reconcileRichMediaAssets()"]
        UI["Admin Studio<br/>/news, /news/[id], /news/categories"]
    end

    subgraph DataLayer["Data & Cache Layer"]
        PG[("PostgreSQL 16<br/>NewsCategory + NewsArticle<br/>+ Translations + Cross-Links")]
        REDIS[("Redis 7<br/>Catalog Cache (Anti-Stampede)<br/>+ Buffered View Counter")]
        R2[("Cloudflare R2<br/>WebP Covers + Inline Images/MP4")]
    end

    subgraph PublicWeb["apps/web (canthogreenexpo.com)"]
        HOME["Homepage /<br/>Header Tab + Featured News Section"]
        PORTAL["/tin-tuc<br/>Hero Cover + 4 Side + Category Blocks"]
        CATPAGE["/tin-tuc/chuyen-muc/[slug]<br/>SEO Silo Category Archive"]
        DETAIL["/tin-tuc/[slug]<br/>NewsArticle + RichContentRenderer<br/>+ Linked 3D Products & 360° Tours"]
        SEO["SEO & AI-SEO Engine<br/>sitemap.xml · robots.txt · llms.txt<br/>JSON-LD NewsArticle & BreadcrumbList"]
    end

    UI --> CATAPI --> PG
    UI --> NEWSAPI --> PG
    UI --> TRANS
    NEWSAPI --> RECON --> PG
    NEWSAPI -->|Invalidate Tags| REDIS
    PG --> REDIS --> HOME & PORTAL & CATPAGE & DETAIL & SEO
    R2 --> PORTAL & DETAIL
```

---

## 2. Exact Directory & File Map

| Action | File Path | Single Responsibility |
| :--- | :--- | :--- |
| **Edit** | `packages/db/prisma/schema.prisma` | Add `NewsCategory`, `NewsCategoryTranslation`, `NewsArticle`, `NewsArticleTranslation`, `NewsArticleProduct`, `NewsArticleTour` models and reverse relations on `Product` / `TourScene`. |
| **Create** | `packages/db/prisma/seed-news.ts` | **Non-destructive, isolated** news seeder (`pnpm --filter @greenexpo/db db:seed-news`) that inserts the 6 official bilingual `NewsCategory` rows (using `update: {}`) and sample bilingual `NewsArticle` rows ONLY when `NewsArticle` table is empty — NEVER touches existing `Product`, `TourScene`, or `AdminUser` records! |
| **Edit** | `packages/db/src/redis.ts` | Ensure `invalidateCatalogCache()` clears both `ctge:catalog:*` and `ctge:news:*` keys (and add fire-and-forget `incrementNewsViewCount()` helper). |
| **Edit** | `packages/contracts/src/rbac.ts` | Add `news:read`, `news:write`, `news:publish`, `news:delete`, `news:categories` permissions (`ADMIN` gets article CRUD/publish; `SUPER_ADMIN` additionally manages categories). |
| **Edit** | `packages/contracts/src/schemas.ts` | Add `UpsertNewsCategorySchema`, `UpsertNewsArticleSchema`, `NewsTranslationInputSchema`, and extend `TranslateContentSchema.entityType` to include `"NewsArticle"`. |
| **Edit** | `apps/admin-api/src/lib/media-reconcile.ts` | Include `NewsArticleTranslation.content` when checking cross-entity references before marking R2 keys `ORPHAN`. |
| **Edit** | `apps/admin-api/src/app/api/admin/translate/route.ts` | Add `"content"` to the `[[MEDIA_N]]` protected HTML fields array so News rich media is preserved verbatim during Gemini VI → EN translation. |
| **Create** | `apps/admin-api/src/app/api/admin/news-categories/route.ts` | `GET` (list categories with article counts) and `POST` (create bilingual category, `news:categories`). |
| **Create** | `apps/admin-api/src/app/api/admin/news-categories/[id]/route.ts` | `PUT` (update category) and `DELETE` (safely block delete if articles still exist). |
| **Create** | `apps/admin-api/src/app/api/admin/news/route.ts` | `GET` (list articles with filters) and `POST` (create bilingual article + cross-links + cache sync). |
| **Create** | `apps/admin-api/src/app/api/admin/news/[id]/route.ts` | `GET`, `PUT` (update + orphan reconcile), `PATCH` (quick `PUBLISHED` ↔ `DRAFT` & `isFeatured` toggle), `DELETE` (orphan reconcile + cache sync). |
| **Edit** | `apps/admin-api/src/components/AdminShell.tsx` | Add `"Tin tức"` (`/news`, `Newspaper` icon) into `contentNav` right after `"Tour 360°"`. |
| **Create** | `apps/admin-api/src/components/NewsTableClient.tsx` | Interactive table matching Products/Tours UX: thumbnail, `ExternalLink`, category filter pill, `VI|EN` joined badge, `Nổi bật` star badge, clickable `Xuất bản` ↔ `Nháp` toggle, `Pencil` & `Trash2` icons, link to `/news/categories`. |
| **Create** | `apps/admin-api/src/components/NewsEditorForm.tsx` | Full bilingual article editor: `BilingualTabs` + Gemini VI→EN, auto-slug, category selector, WebP cover uploader, `RichTextEditor` (Phase 7), author/source fields, `isFeatured`/`isPinned`/`isSponsored` toggles, collapsible SEO fields (`seoTitle`, `seoDescription`, `tags`), related 3D products & 360° tours picker. |
| **Create** | `apps/admin-api/src/components/NewsCategoriesClient.tsx` | Clean inline manager for creating, editing, reordering, and toggling active status on bilingual `NewsCategory` rows. |
| **Create** | `apps/admin-api/src/app/news/page.tsx` | Admin News list page. |
| **Create** | `apps/admin-api/src/app/news/new/page.tsx` | Admin Create News page. |
| **Create** | `apps/admin-api/src/app/news/[id]/page.tsx` | Admin Edit News page. |
| **Create** | `apps/admin-api/src/app/news/categories/page.tsx` | Admin News Categories page. |
| **Create** | `apps/web/src/lib/news.ts` | Server-only read layer with Redis anti-stampede caching (`getPublishedNewsCategories`, `getNewsPortalData`, `getNewsByCategory`, `getPublishedNewsBySlug`, `getHomepageFeaturedNews`, `recordNewsView`, `estimateReadingMinutes`) + server-side `sanitizeRichText`. |
| **Edit** | `apps/web/src/lib/ui-copy.ts` | Add `nav.news` (`"Tin tức"` / `"News"`) and full `news` UI copy dictionary (`vi` & `en`). |
| **Edit** | `apps/web/src/components/Header.tsx` | Add `"Tin tức"` (`/tin-tuc`) pill to Desktop & Mobile navigation with active-route highlight for `/tin-tuc*`. |
| **Edit** | `apps/web/src/components/Footer.tsx` | Add `"Tin tức & Sự kiện"` (`/tin-tuc`) link to Column 3 (`Explore`) for sitewide SEO crawlability. |
| **Create** | `apps/web/src/components/HomepageNewsSection.tsx` | Compact editorial showcase for Homepage `/`: 1 big lead story left + 3–4 compact side stories right + `"Xem cổng Tin tức"` CTA. |
| **Edit** | `apps/web/src/app/page.tsx` | Fetch `getHomepageFeaturedNews(locale)` in parallel and render `<HomepageNewsSection />`. |
| **Create** | `apps/web/src/components/NewsPortalView.tsx` | Full Vietnamese major-newspaper layout for `/tin-tuc`: horizontal Category Bar + live search, Hero Cover Split (1 big lead left + 4 compact side right), Pinned Ticker Strip, Latest 3-column grid, and per-category editorial blocks (1 big + 3–4 side). **No ad banners.** |
| **Create** | `apps/web/src/components/NewsArticleDetailView.tsx` | Full article reader for `/tin-tuc/[slug]`: semantic `<article>`, breadcrumbs, category pill, subtle `"Thông tin đối tác"` badge if `isSponsored`, author/source E-E-A-T byline, reading time, cover image, `<RichContentRenderer />`, linked 3D Product & 360° Tour cards, and related articles sidebar. |
| **Create** | `apps/web/src/app/tin-tuc/page.tsx` | Public News Portal SSR page + `generateMetadata`. |
| **Create** | `apps/web/src/app/tin-tuc/chuyen-muc/[slug]/page.tsx` | Public Category Archive SSR page with pagination + `BreadcrumbList` JSON-LD + `generateMetadata`. |
| **Create** | `apps/web/src/app/tin-tuc/[slug]/page.tsx` | Public News Article SSR page + `NewsArticle` & `BreadcrumbList` JSON-LD + `generateMetadata`. |
| **Create** | `apps/web/src/app/sitemap.ts` | Dynamic XML Sitemap covering `/`, `/tin-tuc`, all published Products, 360° Tours, News Categories, and News Articles. |
| **Create** | `apps/web/src/app/robots.ts` | Crawler-friendly `robots.txt` allowing `Googlebot`, `Bingbot`, `OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot` and pointing to `/sitemap.xml`. |
| **Create** | `apps/web/src/app/llms.txt/route.ts` | Concise Markdown overview (`/llms.txt`) of CANTHO GREEN EXPO 2027, 3D exhibits, 360° tours, and official news categories for AI discovery agents. |

---

## 3. Data Models, TypeScript Interfaces & Validation Contracts

### 3.1 Prisma Schema (`packages/db/prisma/schema.prisma`)
Add these models (keeping Prisma strictly pinned at `6.19.3`):

```prisma
model NewsCategory {
  id           String                    @id @default(cuid())
  slug         String                    @unique
  accentColor  String                    @default("#105000")
  sortOrder    Int                       @default(0)
  isActive     Boolean                   @default(true)
  createdAt    DateTime                  @default(now())
  updatedAt    DateTime                  @updatedAt

  translations NewsCategoryTranslation[]
  articles     NewsArticle[]

  @@index([isActive, sortOrder])
}

model NewsCategoryTranslation {
  id          String       @id @default(cuid())
  categoryId  String
  locale      String       // "vi" | "en"
  name        String
  description String       @default("")
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  category    NewsCategory @relation(fields: [categoryId], references: [id], onDelete: Cascade)

  @@unique([categoryId, locale])
  @@index([locale])
}

model NewsArticle {
  id           String                   @id @default(cuid())
  slug         String                   @unique
  categoryId   String
  coverKey     String                   @default("")
  authorName   String                   @default("Ban tổ chức CANTHO GREEN EXPO")
  sourceName   String                   @default("")
  status       PublishStatus            @default(DRAFT)
  isFeatured   Boolean                  @default(false) // Hero Cover Story
  isPinned     Boolean                  @default(false) // Highlights Ticker Strip
  isSponsored  Boolean                  @default(false) // Partner / Service disclosure
  publishedAt  DateTime?
  viewCount    Int                      @default(0)
  createdAt    DateTime                 @default(now())
  updatedAt    DateTime                 @updatedAt

  category     NewsCategory             @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  translations NewsArticleTranslation[]
  productLinks NewsArticleProduct[]
  tourLinks    NewsArticleTour[]

  @@index([status, publishedAt(sort: Desc)])
  @@index([categoryId, status, publishedAt(sort: Desc)])
  @@index([isFeatured, status, publishedAt(sort: Desc)])
}

model NewsArticleTranslation {
  id             String      @id @default(cuid())
  articleId      String
  locale         String      // "vi" | "en"
  title          String
  excerpt        String      @db.Text // Editorial sapo / lead summary
  content        String      @db.Text // Rich HTML (Phase 7: WebP images, R2 MP4, YT/Vimeo)
  seoTitle       String      @default("")
  seoDescription String      @default("")
  tags           Json        @default("[]") // string[]
  createdAt      DateTime    @default(now())
  updatedAt      DateTime    @updatedAt

  article        NewsArticle @relation(fields: [articleId], references: [id], onDelete: Cascade)

  @@unique([articleId, locale])
  @@index([locale])
}

model NewsArticleProduct {
  articleId String
  productId String
  sortOrder Int         @default(0)

  article   NewsArticle @relation(fields: [articleId], references: [id], onDelete: Cascade)
  product   Product     @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@id([articleId, productId])
  @@index([productId])
}

model NewsArticleTour {
  articleId   String
  tourSceneId String
  sortOrder   Int         @default(0)

  article     NewsArticle @relation(fields: [articleId], references: [id], onDelete: Cascade)
  tourScene   TourScene   @relation(fields: [tourSceneId], references: [id], onDelete: Cascade)

  @@id([articleId, tourSceneId])
  @@index([tourSceneId])
}
```
Also add reverse relations `newsLinks NewsArticleProduct[]` on `Product` and `newsLinks NewsArticleTour[]` on `TourScene`.

### 3.2 RBAC Permissions (`packages/contracts/src/rbac.ts`)
- Add `"news:read" | "news:write" | "news:publish" | "news:delete" | "news:categories"` to `Permission`.
- `SUPER_ADMIN`: all 5 permissions.
- `ADMIN`: `news:read`, `news:write`, `news:publish`, `news:delete` (categories managed by `SUPER_ADMIN` so official taxonomy stays consistent).

### 3.3 Zod Validation Contracts (`packages/contracts/src/schemas.ts`)
```ts
export const NewsCategoryTranslationInputSchema = z.object({
  locale: LocaleSchema,
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(""),
});

export const UpsertNewsCategorySchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug chỉ chứa chữ thường, số và dấu gạch ngang."),
  accentColor: z.string().trim().max(30).default("#105000"),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
  translations: z.array(NewsCategoryTranslationInputSchema).min(1),
});

export const NewsTranslationInputSchema = z.object({
  locale: LocaleSchema,
  title: z.string().trim().min(3).max(200),
  excerpt: z.string().trim().min(5).max(600),
  content: z.string().trim().min(10).max(60000),
  seoTitle: z.string().trim().max(120).default(""),
  seoDescription: z.string().trim().max(320).default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
});

export const UpsertNewsArticleSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug chỉ chứa chữ thường, số và dấu gạch ngang."),
  categoryId: z.string().trim().min(1),
  coverKey: z.string().trim().max(500).default(""),
  authorName: z.string().trim().max(120).default("Ban tổ chức CANTHO GREEN EXPO"),
  sourceName: z.string().trim().max(120).default(""),
  status: PublishStatusSchema.default("DRAFT"),
  isFeatured: z.boolean().default(false),
  isPinned: z.boolean().default(false),
  isSponsored: z.boolean().default(false),
  publishedAt: z.string().datetime().nullable().optional(),
  relatedProductIds: z.array(z.string().trim().min(1)).max(8).default([]),
  relatedTourIds: z.array(z.string().trim().min(1)).max(4).default([]),
  translations: z.array(NewsTranslationInputSchema).min(1),
});
```

### 3.4 Seeded Official Categories (6 Tracks)
| `slug` | `vi.name` | `en.name` | `accentColor` | `sortOrder` |
| :--- | :--- | :--- | :--- | :-: |
| `chinh-sach-nong-nghiep` | Chính sách & Nông nghiệp | Policy & Agriculture | `#105000` | 1 |
| `doi-moi-sang-tao` | Đổi mới Sáng tạo | Green Innovation | `#1d6f42` | 2 |
| `san-pham-doanh-nghiep` | Sản phẩm Doanh nghiệp | Business & Exhibits | `#a6650d` | 3 |
| `du-lich-dia-phuong` | Du lịch & Văn hóa | Tourism & Heritage | `#2a8a55` | 4 |
| `su-kien-trien-lam` | Sự kiện Triển lãm | Expo Events | `#b2432c` | 5 |
| `dich-vu-doi-tac` | Dịch vụ & Đối tác | Partners & Services | `#5e6b60` | 6 |

---

## 4. Step-by-Step Implementation Flow

### Step 1: Schema, Isolated News Seeder, Contracts & RBAC
1. Update `packages/db/prisma/schema.prisma` with the 6 News models and reverse relations.
2. Run `pnpm --filter @greenexpo/db db:generate`.
3. Create `packages/db/prisma/seed-news.ts` (and add `"db:seed-news": "tsx prisma/seed-news.ts"` to `packages/db/package.json`) so seeding categories & sample articles NEVER overwrites live production `Product` / `TourScene` records. Also auto-bootstrap the 6 default categories in `/api/admin/news-categories` when `NewsCategory.count() === 0`.
4. Update `packages/db/src/redis.ts` so `invalidateCatalogCache()` clears both `ctge:catalog:*` and `ctge:news:*` instantly, and export `incrementNewsViewCount(articleId)`.
5. Update `packages/contracts/src/rbac.ts` and `packages/contracts/src/schemas.ts`.

### Step 2: Admin News API, Gemini Shield & R2 Orphan Tracking
1. Update `apps/admin-api/src/app/api/admin/translate/route.ts`:
   - Extend `protectedFields` loop from `["story", "intro"]` to `["story", "intro", "content"]` so inline WebP images, R2 MP4 videos, and YouTube/Vimeo embeds in News articles are 100% shielded with `[[MEDIA_N]]` during VI → EN translation.
2. Update `apps/admin-api/src/lib/media-reconcile.ts`:
   - Add `prisma.newsArticleTranslation.findMany({ where: { OR: removedCandidates.map((k) => ({ content: { contains: k } })) } })` to cross-check before marking keys `ORPHAN`.
3. Create API routes:
   - `/api/admin/news-categories` (`GET`, `POST`) and `/api/admin/news-categories/[id]` (`PUT`, `DELETE`).
   - `/api/admin/news` (`GET`, `POST`) and `/api/admin/news/[id]` (`GET`, `PUT`, `PATCH`, `DELETE`).
   - On `POST` / `PUT` / `PATCH`: if `status === "PUBLISHED"` and `publishedAt` is null, set `publishedAt = new Date()`.
   - Always call `syncPublicCache(["/", "/tin-tuc", `/tin-tuc/${slug}`, `/tin-tuc/chuyen-muc/${catSlug}`])` and `writeAuditLog(...)` on every mutation.

### Step 3: Admin CMS Studio UI (`/news`, `/news/new`, `/news/[id]`, `/news/categories`)
1. Add `{ href: "/news", label: "Tin tức", icon: Newspaper }` to `contentNav` in `apps/admin-api/src/components/AdminShell.tsx`.
2. Build `NewsTableClient.tsx` with consistent Phase 6/7 polish:
   - Category filter tabs + search input + `"Quản lý chuyên mục"` button (shown to `SUPER_ADMIN`) + `"Viết bài mới"` CTA.
   - Row columns: Cover thumbnail (`48×36`), Title + `ExternalLink` icon (opens live `/tin-tuc/${slug}`) + subtle `Nổi bật` / `Đối tác` badges, Category pill, joined `VI|EN` pill, clickable `Xuất bản` ↔ `Nháp` status button, `Pencil` & `Trash2` icon buttons, Toast feedback.
3. Build `NewsEditorForm.tsx`:
   - Left column (7 cols): `BilingualTabs` + **Tự động dịch VI → EN (Gemini)**, Title (auto-generates slug), Excerpt (sapo), `RichTextEditor` (full Phase 7 image WebP / MP4 ≤ 50 MB / YouTube & Vimeo), Tags input, and a collapsible **Cấu hình SEO** panel (`SEO Title`, `Meta Description` with live character counters `≤ 60` / `≤ 160` chars).
   - Right column (5 cols): Auto-slug with lock/unlock, Category dropdown, Status (`Nháp` / `Xuất bản`), Author & Source inputs, 3 toggles (`Tin tiêu điểm (Hero)`, `Ghim thông báo (Ticker)`, `Tin đối tác / dịch vụ`), `DirectR2Uploader` for Cover Image (`autoWebp`, `16:10` preview), and checkboxes to link **Sản phẩm 3D** & **Tour 360°** for internal SEO funneling.
4. Build `NewsCategoriesClient.tsx` for `SUPER_ADMIN` category CRUD.

### Step 4: Public Read Layer & Redis Anti-Stampede (`apps/web/src/lib/news.ts`)
1. Implement cached read functions using `getCachedWithLock` (`TTL = 300s`, cache keys `ctge:news:*`):
   - `getPublishedNewsCategories(locale)`
   - `getHomepageFeaturedNews(locale)` (returns 1 hero + 4 side articles)
   - `getNewsPortalData(locale, query?)` (returns categories, 1 cover story, 4 recent/trending side stories, pinned ticker stories, latest grid, and per-category grouped blocks)
   - `getPublishedNewsByCategory(categorySlug, locale, page = 1, pageSize = 12)`
   - `getPublishedNewsBySlug(slug, locale)` (returns full sanitized article, linked 3D Products, linked 360° Tours, and 4 related articles in same category)
2. Server-side sanitization: run `sanitizeRichText(t.content, process.env.MEDIA_CDN_BASE_URL)` inside `news.ts` (zero `NEXT_PUBLIC_*` env vars needed).
3. Redis-buffered views (`recordNewsView(articleId)`): increment `ctge:news:views:${articleId}` in Redis (fire-and-forget, never blocks SSR) so viral traffic never causes PostgreSQL write locks.

### Step 5: Public Editorial Newsroom UI (Vietnamese Major Newspaper Aesthetic)
1. **Design Rules:**
   - **Zero ad banners or sponsored widget boxes** — pure, dignified editorial layout.
   - Full **Light Mode (`#FAF4EE` / `#FFFFFF` / `#105000`) & Dark Mode (`#0A1A10` / `#11261A` / `#A8D97E`)** parity.
   - Smooth GPU-only hover zoom on article thumbnails (`group-hover:scale-[1.03] duration-500 ease-out`) and subtle card lift.
   - Responsive across Mobile (single-column stacked cards), iPad (2-column split), Desktop (12-column editorial grid), and Samsung Galaxy Z Fold.
2. **Header & Homepage Integration:**
   - Add `"Tin tức"` (`/tin-tuc`) to `Header.tsx` (both Desktop pill nav & Mobile dropdown).
   - Add `<HomepageNewsSection />` to `apps/web/src/app/page.tsx`: 1 large Cover Card (left 7 cols) + 3–4 compact thumbnail rows (right 5 cols) + `"Xem cổng Tin tức →"` CTA button.
3. **News Portal (`/tin-tuc` — `NewsPortalView.tsx`):**
   - Top horizontal scrollable **Category Pill Bar** (linking to `/tin-tuc/chuyen-muc/[slug]`) + compact Search input.
   - **Pinned Ticker Strip** (renders only when ≥ 1 article has `isPinned = true`): subtle emerald badge `"TIÊU ĐIỂM"` + clickable headline ticker.
   - **Hero Split (12 cols):** Left 7–8 cols = **Big Lead Story** (`aspect-[16/10]` WebP image, category badge, crisp bold headline, sapo excerpt, author + date). Right 4–5 cols = **"Tin mới nhất"** vertical list of 4 compact thumbnail cards.
   - **Category Showcase Blocks:** For each active category with published articles, render a clean editorial divider with category accent dot + title + `"Xem thêm →"`, followed by the classic Vietnamese newspaper split (**1 featured card left + 3–4 compact side cards right**, or a clean 3-column grid when a category has ≤ 3 articles).
4. **Category Archive (`/tin-tuc/chuyen-muc/[slug]`):**
   - Breadcrumb (`Trang chủ / Tin tức / [Chuyên mục]`), category title + description, 3-column responsive article grid, and clean page navigation (`?page=2`).
5. **Article Detail (`/tin-tuc/[slug]` — `NewsArticleDetailView.tsx`):**
   - Semantic `<article>` with Breadcrumb, Category pill, subtle `"Thông tin đối tác"` / `"Partner Feature"` tag when `isSponsored === true`.
   - `H1` headline, bold journalistic sapo (`excerpt`), E-E-A-T byline (`authorName`, `sourceName`, `publishedAt`, `updatedAt` if substantively edited, estimated reading time, Share / Copy Link button).
   - High-res WebP cover image with rounded `[20px]` frame.
   - Body rendered with `<RichContentRenderer html={article.content} />` (reusing Phase 7 Lightbox, R2 MP4 video, and YouTube/Vimeo Facade).
   - **Internal Linking Hub:** If linked 3D Products or 360° Tours exist, render sleek interactive cards linking straight to `/san-pham/[slug]` and `/trai-nghiem-360/[id]`.
   - Sticky sidebar (desktop) / bottom grid (mobile): **Tin cùng chuyên mục** & **Tin mới nhất**.

### Step 6: Technical SEO & AI-SEO Engine (`apps/web`)
1. `SITE_URL` helper: resolve canonical base from `process.env.SITE_URL || "https://canthogreenexpo.com"` (stripped of trailing slash).
2. **`apps/web/src/app/sitemap.ts`:** Queries `prismaReadOnly` for all `PUBLISHED` products, tours, active news categories, and published news articles; returns full `MetadataRoute.Sitemap` with accurate `lastModified`, `changeFrequency`, and `priority`.
3. **`apps/web/src/app/robots.ts`:**
   - Wildcard `User-agent: *` allowing `/` while disallowing `/api/internal/`.
   - Explicitly declares `sitemap: "${SITE_URL}/sitemap.xml"`.
4. **`apps/web/src/app/llms.txt/route.ts`:**
   - Serves `text/plain; charset=utf-8` concise exhibition directory (brand overview, links to `/`, `/tin-tuc`, top categories, and key 3D/360° showcases) cached for 1 hour so AI search/agents understand the platform cleanly.
5. **JSON-LD & `generateMetadata` on `/tin-tuc/[slug]` and `/tin-tuc/chuyen-muc/[slug]`:**
   - `NewsArticle` schema (`@context: "https://schema.org"`, `headline`, `description`, `image`, `datePublished`, `dateModified`, `inLanguage`, `articleSection`, `author: { "@type": "Organization" | "Person", name }`, `publisher: { "@type": "Organization", name: "CANTHO GREEN EXPO 2027", logo }`, `mainEntityOfPage`).
   - `BreadcrumbList` schema on every category and article page.
   - OpenGraph (`type: "article"`, `publishedTime`, `modifiedTime`, `section`, `images: [coverUrl]`) + `alternates.canonical`.

---

## 5. Security Rules & Common Pitfalls

| Pitfall / Risk | Mandatory Mitigation |
| :--- | :--- |
| **PostgreSQL write storm from `viewCount` on QR spikes** | NEVER run `prisma.newsArticle.update({ viewCount: { increment: 1 } })` on public page renders. Buffer counts in Redis (`INCR`) only. |
| **XSS via rich HTML in `NewsArticleTranslation.content`** | Always run server-side `sanitizeRichText(content, process.env.MEDIA_CDN_BASE_URL)` in `apps/web/src/lib/news.ts` before passing to `RichContentRenderer`. |
| **Deleting a Category that still contains Articles** | Enforce `onDelete: Restrict` in Prisma AND return a clear Vietnamese `409 Conflict` message in `DELETE /api/admin/news-categories/[id]` asking the admin to reassign articles first. |
| **Cosmetic freshness / Fake `dateModified`** | Preserve original `publishedAt` when editing; only show updated date when `updatedAt` materially differs from `publishedAt`. |
| **SEO penalty on partner/service PR articles** | Show clear, dignified disclosure (`Thông tin đối tác`) when `isSponsored = true`; never stuff keywords or hide disclosures. |
| **Overwriting live Products/Tours by re-running `db:seed`** | NEVER run `pnpm db:seed` on production after real R2 products exist. Use isolated `pnpm --filter @greenexpo/db db:seed-news` (plus auto-bootstrap of 6 default categories when table is empty). |
| **Stale News cache after publishing** | `invalidateCatalogCache()` MUST clear `ctge:news:*` alongside `ctge:catalog:*` so newly published/edited articles appear immediately on `/` and `/tin-tuc`. |
| **Docker build failure in `sitemap.ts` / `llms.txt`** | Mark `export const dynamic = "force-dynamic"` and guard with `isDatabaseConfigured()` + `try/catch` so Docker builds succeed even without a live DB connection at build time. |
| **Missing `NewsCategory` tables on Production Postgres** | After deploying `media-worker` + `admin-api` + `fe`, run `cd /app && pnpm db:push && pnpm --filter @greenexpo/db db:seed-news` inside the `media-worker` container (which has full Prisma CLI + workspace). |

---

## 6. Local & Production Verification Checklist

1. **Database & Build:**
   - [ ] `pnpm --filter @greenexpo/db db:generate` succeeds (Prisma `6.19.3`).
   - [ ] `pnpm typecheck` passes 7/7 packages.
   - [ ] `pnpm build` passes across `web`, `admin-api`, and `media-worker` with zero TypeScript or Turbopack errors.
2. **Admin CMS Studio (`admin.canthogreenexpo.com`):**
   - [ ] `/news/categories` lists all 6 seeded bilingual categories; `SUPER_ADMIN` can add/edit/reorder categories; `ADMIN` cannot access category mutation endpoints (`403`).
   - [ ] `/news` shows thumbnail, category filter, `VI|EN` joined badge, quick `Xuất bản` ↔ `Nháp` toggle, `ExternalLink`, `Pencil`, and `Trash2`.
   - [ ] Creating/editing an article with inline WebP image + R2 MP4 video + YouTube embed + clicking **Tự động dịch VI → EN (Gemini)** translates Vietnamese text & captions faithfully while preserving all media URLs intact.
   - [ ] Removing an inline image from an article and saving marks it `ORPHAN` in **Kho Media R2**.
3. **Public Editorial Newsroom & SEO (`canthogreenexpo.com`):**
   - [ ] Homepage `/` renders Header `"Tin tức"` tab and `<HomepageNewsSection />` in both `VI` and `EN`, Light and Dark modes.
   - [ ] `/tin-tuc` renders Hero Split (1 big cover + 4 side stories), Pinned Ticker, Category filter strip, and per-category editorial blocks with **zero ad banners**.
   - [ ] `/tin-tuc/chuyen-muc/[slug]` filters accurately with pagination and valid `BreadcrumbList` JSON-LD.
   - [ ] `/tin-tuc/[slug]` renders `NewsArticle` JSON-LD, OpenGraph tags, Lightbox images, Click-to-Play video facades, and cross-linked 3D Product / 360° Tour cards.
   - [ ] `GET /sitemap.xml`, `GET /robots.txt`, and `GET /llms.txt` all return HTTP `200` with valid XML / plain text.
