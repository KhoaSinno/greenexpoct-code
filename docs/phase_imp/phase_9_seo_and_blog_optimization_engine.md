# Phase 9: Comprehensive SEO, AI-SEO & Editorial Blog Optimization Engine

> **Status:** Planned (Research & Architecture Specification)
> **Scope:** `apps/web`, `apps/admin-api`, `packages/contracts`
> **Target Outcomes:** Top-tier **Google Search**, **Google News / Discover**, **Social Sharing (Facebook / Zalo / LinkedIn)**, and **AI Search Citation (Google AI Overviews, ChatGPT, Perplexity, Gemini)** readiness across all Exhibition Products, 360° Tours, and Editorial Blog Articles.

---

## 1. Module Goal & Architecture Diagram

### Audit Summary (Why Phase 9 Exists)
Phase 8 shipped the core Editorial Newsroom, dynamic `sitemap.xml`, `robots.txt`, `/llms.txt`, and basic `NewsArticle` JSON-LD. A full technical SEO audit of `apps/web` and `apps/admin-api` identified **6 high-leverage gaps** that Phase 9 closes:
1. **Incomplete Sitewide Structured Data & `metadataBase`:** `layout.tsx` lacks `metadataBase` (breaking relative OG URLs on Facebook/Zalo), Homepage `/` lacks `Organization` + `WebSite` + `Event` JSON-LD, and `/san-pham/[slug]` + `/trai-nghiem-360/[id]` lack `Product` / `TouristAttraction` JSON-LD, `canonical`, and bilingual `hreflang`.
2. **Missing Editorial Blog Formatting Primitives:** `RichTextEditor` currently supports `H3` only (skipping `H2`), and lacks **Blockquote** (expert citations — proven `+41%` AI visibility boost in Princeton GEO research) and **Hyperlinks** (essential for internal SEO linking and authoritative source citations).
3. **Missing Reader-Retention & SERP-Feature UX:** Blog articles lack an **Auto Table of Contents (TOC)** with heading anchor IDs (earns Google jump-to-section sitelinks), **Reading Progress Bar**, **Zalo / Facebook / Copy Share Bar**, and **Clickable Tag Cluster Pages** (`/tin-tuc/tag/[tag]`).
4. **Missing Fast-Indexing Feeds & Dynamic OG Cards:** No dedicated **Google News Sitemap (`/news-sitemap.xml`)**, no **RSS 2.0 Feed (`/tin-tuc/rss.xml`)**, and no fallback **Dynamic `1200×630` OpenGraph Image (`/api/og`)** when an article has no custom cover photo.
5. **No Admin SEO Assistant (Yoast / RankMath Experience):** Editors currently have no live Google SERP preview, no realtime SEO quality scorecard (`0–100`), and no 1-click AI SEO metadata generator.
6. **LCP & Crawl Hygiene:** Cover images need explicit `fetchPriority="high"` for Core Web Vitals LCP (`< 1.5s`), thin tag pages (`< 2` articles) must emit `noindex, follow`, and sponsored article outbound links must automatically receive `rel="sponsored noopener noreferrer"`.

### Architecture Flow

```mermaid
flowchart TB
    subgraph AdminSEO["Admin CMS SEO Studio (apps/admin-api)"]
        ED["Upgraded RichTextEditor<br/>H2 · H3 · Blockquote · Links"]
        SCORE["NewsSeoScorecard (0-100)<br/>Live Google SERP Preview"]
        AISEO["POST /api/admin/seo-suggest<br/>(Gemini 3.5 Flash-Lite)"]
    end

    subgraph SanitizeAndEnhance["Server Enhancement Layer (apps/web)"]
        SAN["sanitizeRichText()<br/>Allow H2, Blockquote, Safe <a><br/>Auto rel=sponsored on PR"]
        TOC["extractHeadingToc()<br/>Inject Stable Slug IDs"]
    end

    subgraph PublicBlogUX["Editorial Blog Experience (canthogreenexpo.com)"]
        PROG["Reading Progress Bar"]
        TOCUI["Collapsible Table of Contents"]
        ARTICLE["NewsArticleDetailView<br/>LCP fetchPriority=high + Share"]
        TAGS["/tin-tuc/tag/[tag]<br/>Topical Cluster (noindex if <2)"]
    end

    subgraph Discovery["Technical SEO & AI-SEO Discovery"]
        JSONLD["JSON-LD Graph<br/>Organization · WebSite · Event<br/>Product · TouristAttraction · NewsArticle"]
        FEEDS["/sitemap.xml · /news-sitemap.xml<br/>/tin-tuc/rss.xml · /robots.txt · /llms.txt"]
        OG["GET /api/og<br/>Dynamic 1200x630 Branded Card"]
        HREF["Canonical + Bilingual hreflang<br/>(vi-VN · en-US · x-default)"]
    end

    ED & SCORE & AISEO --> SAN --> TOC --> PublicBlogUX
    PublicBlogUX --> Discovery
```

---

## 2. Exact Directory & File Map

| Action | File Path | Single Responsibility |
| :--- | :--- | :--- |
| **Edit** | `apps/admin-api/src/components/RichTextEditor.tsx` | Add `Heading2` (`H2`), `Blockquote` (`Quote` icon), and safe `Link` popover (`Link2` icon) to toolbar so writers build proper `H1 → H2 → H3` hierarchy, expert quotes, and internal/source links. |
| **Create** | `apps/admin-api/src/app/api/admin/seo-suggest/route.ts` | Authenticated `POST` endpoint calling Gemini `gemini-3.5-flash-lite` (`temperature: 0.2`) to generate optimal Vietnamese/English `seoTitle` (`≤ 60` chars), `seoDescription` (`130–155` chars), and 5–7 `tags` from article title & content. |
| **Create** | `apps/admin-api/src/components/NewsSeoScorecard.tsx` | Lightweight Yoast/RankMath-style client widget: Live Desktop/Mobile **Google SERP Preview**, realtime **SEO Score (`0–100`)** with actionable green/amber/red checks, and 1-click **"Tối ưu SEO bằng AI"** button. |
| **Edit** | `apps/admin-api/src/components/NewsEditorForm.tsx` | Embed `<NewsSeoScorecard />` inside the SEO panel (default visible summary badge + expandable preview/checks). |
| **Edit** | `apps/admin-api/src/app/api/admin/translate/route.ts` | Update Gemini system prompt so `<h2>`, `<blockquote>`, and `<a href="...">` tags & URLs are preserved verbatim while translating inner text. |
| **Edit** | `apps/web/src/proxy.ts` | Exclude `.xml` and `.txt` from proxy matcher so crawlers fetching `/sitemap.xml`, `/news-sitemap.xml`, `/tin-tuc/rss.xml`, `/robots.txt`, `/llms.txt` have zero middleware overhead. |
| **Edit** | `apps/web/src/lib/sanitize-html.ts` | Allow `h2`, `blockquote`, and strictly validated `<a href>` (only `https://`, `http://`, or relative `/...`; auto-add `rel="noopener noreferrer"` for external links and `rel="sponsored noopener noreferrer"` when `isSponsored = true`), plus `extractHeadingToc()` that injects deterministic slug `id`s onto `<h2>`/`<h3>` tags. |
| **Edit** | `apps/web/src/lib/news.ts` | Pass `isSponsored` into `sanitizeRichText`, return `toc: TocItem[]` on `PublicNewsDetail`, and add `getPublishedNewsByTag(tagSlug, locale)` + `getRecentNewsForFeeds()`. |
| **Edit** | `apps/web/src/components/RichContentRenderer.tsx` | Style `<h2>`, `<blockquote>` (editorial green left-border quote box), and `<a>` (underlined emerald links with smooth hover) cleanly in both Light & Dark modes. |
| **Create** | `apps/web/src/components/ReadingProgressBar.tsx` | Ultra-lightweight (`< 1 KB`) sticky top scroll progress bar (`scaleX` GPU transform) for `/tin-tuc/[slug]`. |
| **Edit** | `apps/web/src/components/NewsArticleDetailView.tsx` | Add `<ReadingProgressBar />`, collapsible **Mục lục bài viết (TOC)** when `toc.length >= 2`, `fetchPriority="high"` on cover image, clickable `#tag` links to `/tin-tuc/tag/[slug]`, and Facebook / Zalo / Copy Link share buttons. |
| **Create** | `apps/web/src/app/tin-tuc/tag/[tag]/page.tsx` | Topical cluster archive page for tags. Automatically sets `robots: { index: false, follow: true }` when fewer than 2 articles match (prevents thin-content SEO penalty). |
| **Create** | `apps/web/src/app/api/og/route.tsx` | Dynamic `1200×630` branded OpenGraph card generator using Next.js built-in `ImageResponse` (`next/og`) for articles/categories/pages without a custom cover image. |
| **Create** | `apps/web/src/app/news-sitemap.xml/route.ts` | Dedicated **Google News XML Sitemap** (`xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"`) listing latest published articles with `<news:publication>`, `<news:publication_date>`, and `<news:title>`. |
| **Create** | `apps/web/src/app/tin-tuc/rss.xml/route.ts` | Standard **RSS 2.0 XML Feed** (`application/rss+xml`) for Google News Publisher Center, Zalo OA, and syndication. |
| **Edit** | `apps/web/src/app/robots.ts` | Declare both `sitemap.xml` and `news-sitemap.xml`. |
| **Edit** | `apps/web/src/app/layout.tsx` | Add `metadataBase: new URL(SITE_URL)`, default `openGraph.images: ["/api/og"]`, `alternates`, and global `Organization` + `WebSite` JSON-LD. |
| **Edit** | `apps/web/src/app/page.tsx` | Emit `Event` JSON-LD (`CANTHO GREEN EXPO 2027`, March 19 – Sept 26, 2027, Can Tho City) + `generateMetadata` with `canonical` and bilingual `hreflang`. |
| **Edit** | `apps/web/src/app/san-pham/[slug]/page.tsx` | Add `canonical`, bilingual `hreflang` (`vi-VN`, `en-US`, `x-default`), `Product` JSON-LD, and `BreadcrumbList` JSON-LD. |
| **Edit** | `apps/web/src/app/trai-nghiem-360/[id]/page.tsx` | Add `canonical`, bilingual `hreflang`, `TouristAttraction` JSON-LD, and `BreadcrumbList` JSON-LD. |
| **Edit** | `apps/web/src/app/tin-tuc/[slug]/page.tsx` | Add bilingual `hreflang`, fallback OG image `/api/og?title=...&category=...`, and enhanced `NewsArticle` JSON-LD (`wordCount`, `timeRequired` ISO-8601 duration, `keywords`). |

---

## 3. Data Models, TypeScript Interfaces & SEO Contracts

### 3.1 Table of Contents Contract (`apps/web/src/lib/sanitize-html.ts`)
```ts
export interface TocItem {
  id: string;     // deterministic slug, e.g. "ung-dung-cong-nghe-so"
  text: string;   // plain heading text
  level: 2 | 3;   // H2 or H3
}

export interface SanitizeOptions {
  cdnBaseUrl?: string;
  isSponsored?: boolean;
}
```

### 3.2 AI SEO Suggest API Contract (`POST /api/admin/seo-suggest`)
**Request JSON:**
```ts
{
  locale: "vi" | "en",
  title: string,
  excerpt: string,
  content: string, // stripped to first ~3,000 chars before sending to Gemini
  categoryName?: string
}
```
**Response JSON:**
```ts
{
  ok: true,
  suggestion: {
    seoTitle: string,       // 45-62 chars, front-loaded primary keyword
    seoDescription: string, // 125-158 chars, clear value summary
    tags: string[]          // 5-7 concise Vietnamese or English topical tags
  }
}
```

### 3.3 Realtime SEO Scorecard Rules (`NewsSeoScorecard.tsx`)
Computed 100% client-side in real time (zero server calls, zero lag):

| Check | Weight | Pass Criteria |
| :--- | :-: | :--- |
| **SEO Title Length** | 15 pts | `40 ≤ length ≤ 65` characters (optimal Google SERP truncation threshold) |
| **Meta Description Length** | 15 pts | `110 ≤ length ≤ 160` characters |
| **Article Word Count** | 20 pts | `≥ 300` words (full 20 pts at `≥ 600` words; 10 pts at `300–599` words) |
| **Heading Structure (`H2`/`H3`)** | 15 pts | Contains at least 2 `<h2>` or `<h3>` subheadings (enables TOC + AI passage extraction) |
| **Cover Image Ready** | 10 pts | `coverKey` is uploaded (WebP) for Google Discover & OpenGraph `1200×630` |
| **Tags & Topical Signals** | 10 pts | Between `3` and `8` concise tags |
| **Internal Linking / Cross-Link** | 10 pts | Links to at least 1 3D Product, 360° Tour, or internal `/...` URL |
| **Bilingual EN Readiness** | 5 pts | English translation (`en.title` + `en.content`) completed |

Score bands: **80–100** = Emerald (*Tốt — Chuẩn SEO*), **50–79** = Amber (*Khá — Có thể tối ưu thêm*), **0–49** = Red (*Cần bổ sung*).

### 3.4 Bilingual `hreflang` Helper (`apps/web/src/lib/seo.ts`)
Create a tiny shared helper `buildAlternates(pathname: string)`:
```ts
export function buildAlternates(pathname: string) {
  const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const canonical = `${SITE_URL}${clean === "/" ? "" : clean}`;
  const sep = canonical.includes("?") ? "&" : "?";
  return {
    canonical,
    languages: {
      "vi-VN": canonical,
      "en-US": `${canonical}${sep}lang=en`,
      "x-default": canonical,
    },
  };
}
```

---

## 4. Step-by-Step Implementation Flow

### Step 1: Upgrade Admin Editor for Long-Form SEO & AI-Citable Writing
1. In `apps/admin-api/src/components/RichTextEditor.tsx`:
   - Add **`H2`** (`Heading2` icon), **`Trích dẫn`** (`Quote` icon → `toggleBlockquote()`), and **`Liên kết`** (`Link2` icon → compact animated inline popover accepting `https://...` or `/san-pham/...` or `/tin-tuc/...`, rejecting `javascript:`).
   - Install `@tiptap/extension-link` (`^2.11.5`, matching `@tiptap/react@^2.11.5`) in `apps/admin-api` so Tiptap natively parses/renders `<a href="...">`.
2. Create `apps/admin-api/src/app/api/admin/seo-suggest/route.ts`:
   - Protected by `requirePermission(req, "news:write")` + Redis rate limit (`20 req/min`).
   - Uses `gemini-3.5-flash-lite` with `responseMimeType: "application/json"`, `temperature: 0.2`, strict anti-hallucination prompt grounded strictly in the article's actual Vietnamese/English text.
3. Create `apps/admin-api/src/components/NewsSeoScorecard.tsx` and mount it inside `NewsEditorForm.tsx`:
   - Live Google SERP Preview (shows favicon, `canthogreenexpo.com › tin-tuc › {slug}`, blue `seoTitle`, and gray `seoDescription`).
   - Live `0–100` score badge + expandable checklist.
   - 1-click **"Gợi ý SEO bằng AI (Gemini)"** button that fills `seoTitle`, `seoDescription`, and `tags` (with Toast confirmation).

### Step 2: Upgrade Public Sanitizer, Heading TOC Extractor & Sponsored Link Protection
1. In `apps/web/src/lib/sanitize-html.ts`:
   - Add `"h2"` and `"blockquote"` to `SIMPLE_ALLOWED_TAGS`.
   - Add strict `<a>` handling:
     - Allow `href` ONLY if it starts with `/`, `https://`, or `http://` (strip `javascript:`, `data:`, `vbscript:`).
     - External links (`https://` / `http://` not matching `canthogreenexpo.com`) automatically get `target="_blank"` and `rel="noopener noreferrer"` (or `rel="sponsored noopener noreferrer"` when `options.isSponsored === true`).
   - Add `injectHeadingAnchorsAndExtractToc(sanitizedHtml: string): { html: string; toc: TocItem[] }`:
     - Finds every `<h2>...</h2>` and `<h3>...</h3>`, generates a clean Vietnamese-normalized slug ID (deduplicating `-2`, `-3` if repeated), injects `id="..."`, and returns the ordered `TocItem[]`.
2. Update `apps/web/src/components/RichContentRenderer.tsx`:
   - Style `h2` (`text-xl sm:text-2xl font-extrabold mt-6 mb-2 scroll-mt-24`), `h3` (`text-lg font-bold mt-5 mb-1.5 scroll-mt-24`), `blockquote` (`border-l-4 border-[var(--green)] bg-[var(--surface-2)] rounded-r-2xl px-4 py-3 italic`), and `a` (`text-[var(--green)] underline underline-offset-2 font-semibold hover:opacity-80`).

### Step 3: Blog Reader UX Enhancements (TOC, Progress Bar, Tag Clusters, Social Share)
1. Create `apps/web/src/components/ReadingProgressBar.tsx`:
   - Fixed 3px emerald-to-gold bar (`bg-gradient-to-r from-[#105000] via-[#3f8a60] to-[#FFCF82]`) at the very top of the viewport using `transform: scaleX(progress)` on passive scroll listener (60fps GPU).
2. Enhance `apps/web/src/components/NewsArticleDetailView.tsx`:
   - Render `<ReadingProgressBar />`.
   - Render collapsible **Mục lục bài viết** card right below the sapo when `article.toc.length >= 2`, with smooth anchor jump links (`#heading-id`).
   - Set `fetchPriority="high"` on the article cover `<img>` for optimal LCP.
   - Turn `#tag` chips into clickable `<Link href="/tin-tuc/tag/...">` pills.
   - Add dedicated **Facebook Share** (`facebook.com/sharer/sharer.php`), **Zalo Share** (`zalo.me/share`), and **Copy Link** buttons.
3. Create `apps/web/src/app/tin-tuc/tag/[tag]/page.tsx`:
   - Queries published articles matching the tag, renders the clean 3-column `ArticleGridCard` layout, and sets `robots: { index: articles.length >= 2, follow: true }` to keep Google's index 100% free of thin tag pages.

### Step 4: Dynamic Branded OG Image (`/api/og`), Google News Sitemap & RSS 2.0 Feed
1. Create `apps/web/src/app/api/og/route.tsx`:
   - Uses `ImageResponse` from `next/og` (`1200×630`) to render a crisp CANTHO GREEN EXPO 2027 forest-green gradient social card with category pill, bold article title, and brand badge whenever an article or category page has no custom cover photo.
2. Create `apps/web/src/app/news-sitemap.xml/route.ts` (`export const dynamic = "force-dynamic"`):
   - Emits valid Google News XML (`xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"`) for the latest published articles (capped at 100, with `<news:publication><news:name>CANTHO GREEN EXPO 2027</news:name><news:language>vi</news:language></news:publication>`).
3. Create `apps/web/src/app/tin-tuc/rss.xml/route.ts` (`export const dynamic = "force-dynamic"`):
   - Emits valid RSS 2.0 XML (`Content-Type: application/rss+xml; charset=utf-8`, `Cache-Control: public, max-age=1800`) with `<title>`, `<link>`, `<guid>`, `<pubDate>`, `<category>`, and `<description>`.
4. Update `apps/web/src/app/robots.ts` to list both `${SITE_URL}/sitemap.xml` and `${SITE_URL}/news-sitemap.xml`.

### Step 5: Sitewide `metadataBase`, `hreflang` & Complete JSON-LD Graph
1. Create `apps/web/src/lib/seo.ts` exporting `SITE_URL`, `buildAlternates(pathname)`, and JSON-LD builders.
2. Update `apps/web/src/app/layout.tsx`:
   - Add `metadataBase: new URL(SITE_URL)`, default `openGraph.images: ["/api/og"]`, RSS `<link rel="alternate" type="application/rss+xml" href="/tin-tuc/rss.xml" />`, and `Organization` + `WebSite` JSON-LD.
3. Update `apps/web/src/app/page.tsx`:
   - Add `generateMetadata` with `buildAlternates("/")` and emit `Event` JSON-LD (`CANTHO GREEN EXPO 2027`, `startDate: "2027-03-19"`, `endDate: "2027-09-26"`, `location: Can Tho City`).
4. Update `apps/web/src/app/san-pham/[slug]/page.tsx`:
   - Add `buildAlternates(`/san-pham/${slug}`)` and emit `Product` + `BreadcrumbList` JSON-LD.
5. Update `apps/web/src/app/trai-nghiem-360/[id]/page.tsx`:
   - Add `buildAlternates(`/trai-nghiem-360/${id}`)` and emit `TouristAttraction` + `BreadcrumbList` JSON-LD.
6. Update `apps/web/src/app/tin-tuc/[slug]/page.tsx`:
   - Add `buildAlternates(`/tin-tuc/${slug}`)`, dynamic `/api/og` fallback image, and enrich `NewsArticle` JSON-LD with `wordCount` and `timeRequired` (`PT{mins}M`).

---

## 5. Security Rules & SEO Pitfalls to Avoid

| Pitfall / Risk | Mandatory Mitigation |
| :--- | :--- |
| **XSS via `<a href="javascript:alert(1)">`** | `sanitizeRichText()` strictly rejects any `href` not matching `^(\/|https?:\/\/)` and strips all non-allowlisted attributes. |
| **Google spam penalty on partner/service PR links** | Automatically inject `rel="sponsored noopener noreferrer"` on external `<a>` tags whenever `article.isSponsored === true`. |
| **Thin-content index bloat from single-article tags** | `/tin-tuc/tag/[tag]` emits `robots: { index: false, follow: true }` whenever fewer than 2 published articles share that tag. |
| **Broken relative OG images on Facebook / Zalo** | Always set `metadataBase: new URL(SITE_URL)` in `layout.tsx` and use absolute `https://` URLs in OpenGraph & JSON-LD. |
| **Deprecated Schema spam (`FAQPage` / `HowTo`)** | Do NOT add `FAQPage` or `HowTo` schema (Google retired HowTo in 2023 and stopped FAQ rich results in May 2026). Stick strictly to supported high-value schemas: `Organization`, `WebSite`, `Event`, `NewsArticle`, `Product`, `TouristAttraction`, `BreadcrumbList`. |
| **Vietnamese diacritics turning into `□□□` in `/api/og`** | Satori's default font lacks Vietnamese glyphs. Load local `.woff` buffers (`inter-tight-vietnamese-700-normal.woff` + `inter-tight-latin-700-normal.woff` copied into `apps/web/public/fonts/`) so `ImageResponse` renders crisp Vietnamese text offline inside Alpine Docker. |
| **Broken XML in `/news-sitemap.xml` & `/tin-tuc/rss.xml` on `&`** | Titles like *"Nông nghiệp & Môi trường"* break unescaped XML. Always sanitize every XML text node with `escapeXml()` (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`). |
| **Docker build crashes in XML/OG routes** | Mark `/news-sitemap.xml`, `/tin-tuc/rss.xml`, and `/api/og` as `export const dynamic = "force-dynamic"` and guard all DB queries with `isDatabaseConfigured()` + `try/catch`. |
| **Keyword stuffing hurting AI-SEO (-8% visibility)** | Prompt `/api/admin/seo-suggest` and the scorecard to reward clarity, depth, headings, and citations—never repetitive keyword stuffing. |

---

## 6. Local & Production Verification Checklist

1. **Typecheck & Build:**
   - [ ] `pnpm typecheck` passes 7/7 packages.
   - [ ] `pnpm build` passes across `web`, `admin-api`, and `media-worker` (zero errors on `/api/og`, `/news-sitemap.xml`, `/tin-tuc/rss.xml`).
2. **Admin CMS SEO Studio (`admin.canthogreenexpo.com/news`):**
   - [ ] `RichTextEditor` toolbar inserts `H2`, `Blockquote`, and `Link` cleanly without breaking existing `H3`, WebP images, or Videos.
   - [ ] Live `NewsSeoScorecard` updates score (`0–100`) and Google SERP preview in real time as you type.
   - [ ] Clicking **"Gợi ý SEO bằng AI (Gemini)"** fills `seoTitle`, `seoDescription`, and `tags` accurately based on the article content.
3. **Public SEO & Blog Experience (`canthogreenexpo.com`):**
   - [ ] `GET /sitemap.xml`, `GET /news-sitemap.xml`, `GET /tin-tuc/rss.xml`, `GET /robots.txt`, `GET /llms.txt`, and `GET /api/og?title=Can+Tho+Green+Expo` all return HTTP `200` with valid content types.
   - [ ] Inspect `<head>` on `/`, `/san-pham/[slug]`, `/trai-nghiem-360/[id]`, `/tin-tuc/[slug]` → verify `canonical`, `hreflang` (`vi-VN`, `en-US`, `x-default`), `og:image`, and valid JSON-LD (`Organization`, `WebSite`, `Event`, `Product`, `TouristAttraction`, `NewsArticle`, `BreadcrumbList`) via Google Rich Results Test.
   - [ ] Open a long blog article on mobile & desktop → verify **Reading Progress Bar**, collapsible **Mục lục bài viết (TOC)** smooth jump, `<blockquote>` styling, clickable `#tags`, and `rel="sponsored"` on sponsored external links.
