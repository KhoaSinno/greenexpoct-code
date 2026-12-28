export const SITE_URL = (
  process.env.SITE_URL || "https://canthogreenexpo.com"
).replace(/\/+$/, "");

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

export function buildOgImageUrl(params: {
  title: string;
  category?: string;
}): string {
  const qs = new URLSearchParams();
  qs.set("title", params.title.slice(0, 140));
  if (params.category) qs.set("category", params.category.slice(0, 60));
  return `${SITE_URL}/api/og?${qs.toString()}`;
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
