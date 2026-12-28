import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isSupportedLocale } from "@greenexpo/contracts/locale";

const LOCALE_COOKIE_NAME = "ctge_locale";

/**
 * Captures `?lang=vi` or `?lang=en` from printed exhibition standee QR codes,
 * persists the preference in a 1-year cookie, and forwards `x-ctge-locale`
 * so the very first SSR render serves the exact requested language.
 */
export function proxy(request: NextRequest) {
  const langParam = request.nextUrl.searchParams.get("lang")?.toLowerCase();
  if (!isSupportedLocale(langParam)) {
    return NextResponse.next();
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-ctge-locale", langParam);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  response.cookies.set(LOCALE_COOKIE_NAME, langParam, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|api/|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|ico|woff|woff2|glb|usdz|mp3|xml|txt)$).*)",
  ],
};
