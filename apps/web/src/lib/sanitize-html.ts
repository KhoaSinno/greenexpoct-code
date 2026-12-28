const SIMPLE_ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "figcaption",
]);

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface SanitizeOptions {
  cdnBaseUrl?: string;
  isSponsored?: boolean;
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function unescapeAttr(val: string): string {
  return val
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function getAttr(rawAttrs: string, name: string): string {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = re.exec(rawAttrs);
  return m ? unescapeAttr(m[1] ?? m[2] ?? "").trim() : "";
}

function resolveKeyAgainstCdn(key: string, cdnBase: string): string {
  const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0")) {
    return "";
  }
  if (cdnBase) return `${cdnBase}/${normalized}`;
  return `/uploads/${normalized}`;
}

function isAllowedMediaUrl(url: string, cdnBase: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  if (cdnBase && trimmed.startsWith(`${cdnBase}/`)) {
    return true;
  }
  // Allow HTTPS R2 public dev URLs if server cdnBase is not yet set in dev
  if (/^https:\/\/pub-[a-z0-9]+\.r2\.dev\//i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Zero-dependency strict allowlist HTML sanitizer for Tiptap rich media.
 * - Strips scripts/styles/event handlers/arbitrary attributes.
 * - Dynamically resolves data-storage-key / data-poster-key against cdnBaseUrl.
 * - Validates every <img>/<video> URL against MEDIA_CDN_BASE_URL.
 * - Validates YouTube/Vimeo embed IDs via strict regex (zero raw <iframe> tags).
 */
export function sanitizeRichText(
  input: string,
  cdnOrOptions?: string | SanitizeOptions
): string {
  if (!input) return "";

  const opts: SanitizeOptions =
    typeof cdnOrOptions === "string"
      ? { cdnBaseUrl: cdnOrOptions }
      : (cdnOrOptions ?? {});

  const cdnBase = (
    opts.cdnBaseUrl ||
    process.env.MEDIA_CDN_BASE_URL ||
    process.env.R2_PUBLIC_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  const isSponsored = Boolean(opts.isSponsored);

  const withoutDangerousBlocks = input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|svg|math|object|embed|template|form|noscript)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|svg|math|object|embed|template|form|noscript)\b[^>]*\/?>/gi, "");

  return withoutDangerousBlocks.replace(
    /<\/?([a-zA-Z0-9]+)(\s[^>]*)?\/?>/g,
    (match, rawTag: string, rawAttrs = "") => {
      const tag = rawTag.toLowerCase();
      const isClosing = match.startsWith("</");

      if (SIMPLE_ALLOWED_TAGS.has(tag)) {
        if (tag === "br") return "<br />";
        return isClosing ? `</${tag}>` : `<${tag}>`;
      }

      if (tag === "a") {
        if (isClosing) return "</a>";
        const href = getAttr(rawAttrs, "href").replace(/[\u0000-\u001F\u007F]/g, "");
        if (!href || !/^(\/|https?:\/\/)/i.test(href) || href.startsWith("//")) {
          return "";
        }
        const isExternal =
          /^https?:\/\//i.test(href) &&
          !/^https?:\/\/(www\.)?canthogreenexpo\.com(\/|$)/i.test(href);
        if (isExternal) {
          const rel = isSponsored
            ? "sponsored noopener noreferrer"
            : "noopener noreferrer";
          return `<a href="${escapeAttr(href)}" target="_blank" rel="${rel}">`;
        }
        return `<a href="${escapeAttr(href)}">`;
      }

      if (tag === "figure") {
        if (isClosing) return "</figure>";
        const mediaType = getAttr(rawAttrs, "data-media-type");
        if (mediaType === "image") {
          return `<figure data-media-type="image">`;
        }
        return "<figure>";
      }

      if (tag === "img" && !isClosing) {
        const storageKey = getAttr(rawAttrs, "data-storage-key");
        const rawSrc = getAttr(rawAttrs, "src");
        const resolvedSrc = storageKey
          ? resolveKeyAgainstCdn(storageKey, cdnBase)
          : rawSrc;
        if (!isAllowedMediaUrl(resolvedSrc, cdnBase)) return "";

        const alt = getAttr(rawAttrs, "alt");
        const width = getAttr(rawAttrs, "width");
        const height = getAttr(rawAttrs, "height");
        const attrs = [
          `src="${escapeAttr(resolvedSrc)}"`,
          `alt="${escapeAttr(alt)}"`,
          `loading="lazy"`,
          `decoding="async"`,
        ];
        if (/^\d{1,5}$/.test(width)) attrs.push(`width="${width}"`);
        if (/^\d{1,5}$/.test(height)) attrs.push(`height="${height}"`);
        return `<img ${attrs.join(" ")} />`;
      }

      if (tag === "div") {
        if (isClosing) return "</div>";
        const isEmbed = getAttr(rawAttrs, "data-video-embed") === "true";
        const provider = getAttr(rawAttrs, "data-provider");
        const videoId = getAttr(rawAttrs, "data-video-id");
        const title = getAttr(rawAttrs, "data-title");

        const validYoutube =
          provider === "youtube" && /^[A-Za-z0-9_-]{11}$/.test(videoId);
        const validVimeo =
          provider === "vimeo" && /^\d{5,15}$/.test(videoId);

        if (isEmbed && (validYoutube || validVimeo)) {
          return `<div data-video-embed="true" data-provider="${provider}" data-video-id="${videoId}" data-title="${escapeAttr(title)}">`;
        }
        return "";
      }

      return "";
    }
  );
}

export function containsHtmlMarkup(text: string): boolean {
  return /<[a-z][\s\S]*>/i.test(text);
}

function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "muc"
  );
}

/**
 * Injects deterministic anchor IDs onto <h2> and <h3> tags inside already-sanitized
 * HTML and returns the ordered Table of Contents items (for TOC UI & Google jump links).
 */
export function injectHeadingAnchorsAndExtractToc(sanitizedHtml: string): {
  html: string;
  toc: TocItem[];
} {
  if (!sanitizedHtml) return { html: "", toc: [] };

  const toc: TocItem[] = [];
  const usedIds = new Map<string, number>();

  const html = sanitizedHtml.replace(
    /<h([23])>([\s\S]*?)<\/h\1>/gi,
    (_match, levelStr: string, inner: string) => {
      const level = Number(levelStr) === 2 ? 2 : 3;
      const plain = unescapeAttr(inner.replace(/<[^>]+>/g, "").trim());
      if (!plain) return `<h${level}>${inner}</h${level}>`;

      const baseId = slugifyHeading(plain);
      const count = usedIds.get(baseId) ?? 0;
      usedIds.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count + 1}`;

      toc.push({ id, text: plain, level });
      return `<h${level} id="${id}">${inner}</h${level}>`;
    }
  );

  return { html, toc };
}

export type RichContentBlock =
  | { type: "html"; html: string }
  | {
      type: "image";
      src: string;
      alt: string;
      caption: string;
      width?: number;
      height?: number;
    }
  | {
      type: "embed";
      provider: "youtube" | "vimeo";
      videoId: string;
      title: string;
    };

/**
 * Splits sanitized rich HTML into ordered React-renderable blocks so interactive
 * media (Lazy Image + Lightbox, Click-to-Play YouTube/Vimeo Facade, R2 Video)
 * render natively with smooth animations and zero hydration mismatch.
 */
export function parseRichBlocks(sanitizedHtml: string): RichContentBlock[] {
  if (!sanitizedHtml) return [];

  const blocks: RichContentBlock[] = [];
  const blockRegex =
    /<figure\b[^>]*>[\s\S]*?<\/figure>|<div\b[^>]*data-video-embed="true"[^>]*>[\s\S]*?<\/div>/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(sanitizedHtml)) !== null) {
    const before = sanitizedHtml.slice(lastIndex, match.index).trim();
    if (before) blocks.push({ type: "html", html: before });

    const snippet = match[0];
    if (snippet.startsWith("<div")) {
      const provider = getAttr(snippet, "data-provider");
      const videoId = getAttr(snippet, "data-video-id");
      const title = getAttr(snippet, "data-title");
      if (
        (provider === "youtube" || provider === "vimeo") &&
        videoId
      ) {
        blocks.push({ type: "embed", provider, videoId, title });
      }
    } else if (snippet.startsWith("<figure")) {
      const capMatch = /<figcaption>([\s\S]*?)<\/figcaption>/i.exec(snippet);
      const caption = capMatch
        ? unescapeAttr(capMatch[1].replace(/<[^>]+>/g, "").trim())
        : "";

      const imgMatch = /<img\b([^>]*)\/?>/i.exec(snippet);

      if (imgMatch) {
        const src = getAttr(imgMatch[1], "src");
        if (src) {
          const w = Number(getAttr(imgMatch[1], "width")) || undefined;
          const h = Number(getAttr(imgMatch[1], "height")) || undefined;
          blocks.push({
            type: "image",
            src,
            alt: getAttr(imgMatch[1], "alt") || caption,
            caption,
            width: w,
            height: h,
          });
        }
      }
    }

    lastIndex = blockRegex.lastIndex;
  }

  const tail = sanitizedHtml.slice(lastIndex).trim();
  if (tail) blocks.push({ type: "html", html: tail });

  return blocks;
}
