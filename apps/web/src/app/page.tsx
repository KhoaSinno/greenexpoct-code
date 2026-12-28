import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { HeroBanner } from "@/components/HeroBanner";
import { StatsStrip } from "@/components/StatsStrip";
import { Tour360Section } from "@/components/Tour360Section";
import { ProductsSection } from "@/components/ProductsSection";
import { HomepageNewsSection } from "@/components/HomepageNewsSection";
import { Footer } from "@/components/Footer";
import {
  getPublishedProducts,
  getPublishedTourScenes,
  toHomepageProductCards,
  toHomepageTourCards,
} from "@/lib/catalog";
import { getHomepageFeaturedNews } from "@/lib/news";
import { getRequestLocale } from "@/lib/i18n";
import { SITE_URL, buildAlternates, safeJsonLd } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const title =
    locale === "en"
      ? "CANTHO GREEN EXPO 2027 — 3D, AR & 360° Digital Exhibition"
      : "CANTHO GREEN EXPO 2027 — Triển lãm Số 3D · AR · Tour 360° Cần Thơ";
  const description =
    locale === "en"
      ? "Official digital exhibition of Can Tho City featuring interactive 3D & AR exhibits, ultra-sharp 360° virtual tours, and green agriculture news."
      : "Triển lãm số chính thức Thành phố Cần Thơ — Khám phá không gian 360° siêu nét, xoay mô hình sản phẩm 3D/AR và cập nhật tin tức nông nghiệp xanh.";

  return {
    title,
    description,
    alternates: buildAlternates("/"),
    openGraph: {
      title,
      description,
      url: SITE_URL,
      type: "website",
      images: [{ url: `${SITE_URL}/hero-cantho-pavilion.webp`, width: 1200, height: 630 }],
    },
  };
}

export default async function HomePage() {
  const locale = await getRequestLocale();
  const [products, scenes, featuredNews] = await Promise.all([
    getPublishedProducts(locale),
    getPublishedTourScenes(locale),
    getHomepageFeaturedNews(locale),
  ]);

  const eventJsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: "CANTHO GREEN EXPO 2027",
    description:
      locale === "en"
        ? "Can Tho City 3D, AR & 360° Digital Exhibition for Green Agriculture, Innovation, and Sustainable Tourism."
        : "Triển lãm Số 3D · AR · 360° Thành phố Cần Thơ về Nông nghiệp xanh, Đổi mới sáng tạo và Du lịch bền vững.",
    startDate: "2027-03-19T08:30:00+07:00",
    endDate: "2027-09-26T21:00:00+07:00",
    eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    image: [`${SITE_URL}/hero-cantho-pavilion.webp`],
    location: {
      "@type": "Place",
      name: "Trung tâm Xúc tiến Đầu tư – Thương mại & Hội chợ Triển lãm Cần Thơ",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Cần Thơ",
        addressCountry: "VN",
      },
    },
    organizer: {
      "@type": "Organization",
      name: "CANTHO GREEN EXPO 2027",
      url: SITE_URL,
    },
  };

  const homeProducts = toHomepageProductCards(products);
  const homeScenes = toHomepageTourCards(scenes);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(eventJsonLd) }}
      />
      <Header locale={locale} />
      <main className="flex-1">
        <HeroBanner locale={locale} />
        <StatsStrip locale={locale} />
        <Tour360Section scenes={homeScenes} locale={locale} />
        <ProductsSection products={homeProducts} locale={locale} />
        <HomepageNewsSection
          hero={featuredNews.hero}
          side={featuredNews.side}
          locale={locale}
        />
      </main>
      <Footer locale={locale} />
    </div>
  );
}
