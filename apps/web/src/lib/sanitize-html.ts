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
  "h3",
  "h4",
  "figcaption",
]);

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
export function sanitizeRichText(input: string, cdnBaseUrl?: string): string {
  if (!input) return "";

  const cdnBase = (
    cdnBaseUrl ||
    process.env.MEDIA_CDN_BASE_URL ||
    process.env.R2_PUBLIC_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  const withoutDangerousBlocks = input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "");

  return withoutDangerousBlocks.replace(
    /<\/?([a-zA-Z0-9]+)(\s[^>]*)?\/?>/g,
    (match, rawTag: string, rawAttrs = "") => {
      const tag = rawTag.toLowerCase();
      const isClosing = match.startsWith("</");

      if (SIMPLE_ALLOWED_TAGS.has(tag)) {
        if (tag === "br") return "<br />";
        return isClosing ? `</${tag}>` : `<${tag}>`;
      }

      if (tag === "figure") {
        if (isClosing) return "</figure>";
        const mediaType = getAttr(rawAttrs, "data-media-type");
        if (mediaType === "image" || mediaType === "video") {
          return `<figure data-media-type="${mediaType}">`;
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

      if (tag === "video") {
        if (isClosing) return "</video>";
        const storageKey = getAttr(rawAttrs, "data-storage-key");
        const posterKey = getAttr(rawAttrs, "data-poster-key");
        const rawSrc = getAttr(rawAttrs, "src");
        const rawPoster = getAttr(rawAttrs, "poster");

        const resolvedSrc = storageKey
          ? resolveKeyAgainstCdn(storageKey, cdnBase)
          : rawSrc;
        if (!isAllowedMediaUrl(resolvedSrc, cdnBase)) return "";

        const resolvedPoster = posterKey
          ? resolveKeyAgainstCdn(posterKey, cdnBase)
          : rawPoster;

        const attrs = [
          `src="${escapeAttr(resolvedSrc)}"`,
          `controls`,
          `playsinline`,
          `preload="none"`,
        ];
        if (resolvedPoster && isAllowedMediaUrl(resolvedPoster, cdnBase)) {
          attrs.push(`poster="${escapeAttr(resolvedPoster)}"`);
        }
        return `<video ${attrs.join(" ")}>`;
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
      type: "video";
      src: string;
      poster?: string;
      caption: string;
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
      const vidMatch = /<video\b([^>]*)>/i.exec(snippet);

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
      } else if (vidMatch) {
        const src = getAttr(vidMatch[1], "src");
        if (src) {
          blocks.push({
            type: "video",
            src,
            poster: getAttr(vidMatch[1], "poster") || undefined,
            caption,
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
