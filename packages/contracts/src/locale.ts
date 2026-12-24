export const SUPPORTED_LOCALES = ["vi", "en"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "vi";

export function isSupportedLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value.toLowerCase())
  );
}

/**
 * Resolves preferred locale from explicit param, cookie, or Accept-Language header.
 * Ideal for international diplomatic guests scanning QR codes on foreign devices.
 */
export function resolveLocale(params: {
  explicit?: string | null;
  cookieLocale?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  if (params.explicit && isSupportedLocale(params.explicit)) {
    return params.explicit.toLowerCase() as Locale;
  }
  if (params.cookieLocale && isSupportedLocale(params.cookieLocale)) {
    return params.cookieLocale.toLowerCase() as Locale;
  }
  if (params.acceptLanguage) {
    const primary = params.acceptLanguage
      .split(",")
      .map((part) => part.trim().split(";")[0]?.toLowerCase() || "")
      .find((lang) => lang.startsWith("vi") || lang.startsWith("en"));
    if (primary?.startsWith("en")) return "en";
    if (primary?.startsWith("vi")) return "vi";
    // Any non-Vietnamese international guest defaults to English
    if (!params.acceptLanguage.toLowerCase().includes("vi")) {
      return "en";
    }
  }
  return DEFAULT_LOCALE;
}
