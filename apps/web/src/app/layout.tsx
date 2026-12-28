import type { Metadata } from "next";
import "@fontsource/inter-tight/400.css";
import "@fontsource/inter-tight/500.css";
import "@fontsource/inter-tight/600.css";
import "@fontsource/inter-tight/700.css";
import "@fontsource/inter-tight/800.css";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";
import { getRequestLocale } from "@/lib/i18n";
import { SITE_URL, buildOgImageUrl, safeJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "CANTHO GREEN EXPO 2027 — Triển lãm Số 3D · AR · Tour 360° Cần Thơ",
  description:
    "CANTHO GREEN EXPO 2027 Digital Exhibition: Experience Can Tho in ultra-sharp 360° virtual tours, interactive 3D & AR exhibits, and official green agriculture news.",
  openGraph: {
    siteName: "CANTHO GREEN EXPO 2027",
    type: "website",
    images: [
      {
        url: buildOgImageUrl({
          title: "CANTHO GREEN EXPO 2027 — Triển lãm Số 3D · AR · 360°",
        }),
        width: 1200,
        height: 630,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
  },
  alternates: {
    types: {
      "application/rss+xml": `${SITE_URL}/tin-tuc/rss.xml`,
    },
  },
  verification: {
    google: "2XDRWZ54rN7qCxsXRJf0DFu1rSQUKJPMLNfjWrriXt8",
  },
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('ctge-theme');
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  } catch (e) {}
})();
`;

function getCdnOrigin(): string | null {
  const raw = (process.env.MEDIA_CDN_BASE_URL || "").trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getRequestLocale();
  const cdnOrigin = getCdnOrigin();

  return (
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className="h-full antialiased scroll-smooth"
    >
      <head>
        {cdnOrigin && (
          <>
            <link rel="preconnect" href={cdnOrigin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={cdnOrigin} />
          </>
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd([
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                name: "CANTHO GREEN EXPO 2027",
                url: SITE_URL,
                logo: `${SITE_URL}/logo_ct.webp`,
              },
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: "CANTHO GREEN EXPO 2027",
                url: SITE_URL,
                inLanguage: ["vi-VN", "en-US"],
              },
            ]),
          }}
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
