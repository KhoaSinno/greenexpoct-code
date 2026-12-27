import { cookies, headers } from "next/headers";
import { resolveLocale, type Locale } from "@greenexpo/contracts/locale";

export const LOCALE_COOKIE_NAME = "ctge_locale";

export async function getRequestLocale(explicit?: string | null): Promise<Locale> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  return resolveLocale({
    explicit: explicit || headerStore.get("x-ctge-locale"),
    cookieLocale: cookieStore.get(LOCALE_COOKIE_NAME)?.value,
    acceptLanguage: headerStore.get("accept-language"),
  });
}
