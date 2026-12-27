const ALLOWED_TAGS = new Set([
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
]);

/**
 * Zero-dependency strict allowlist HTML sanitizer for Tiptap rich text.
 * Strips all scripts/styles and removes every HTML attribute (onclick, style, href, etc.).
 */
export function sanitizeRichText(input: string): string {
  if (!input) return "";
  const withoutDangerousBlocks = input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "");

  return withoutDangerousBlocks.replace(
    /<\/?([a-zA-Z0-9]+)(?:\s[^>]*)?\/?>/g,
    (match, rawTag: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      const isClosing = match.startsWith("</");
      if (tag === "br") return "<br />";
      return isClosing ? `</${tag}>` : `<${tag}>`;
    }
  );
}

export function containsHtmlMarkup(text: string): boolean {
  return /<[a-z][\s\S]*>/i.test(text);
}
