import { Header } from "@/components/Header";
import { HeroBanner } from "@/components/HeroBanner";
import { StatsStrip } from "@/components/StatsStrip";
import { Tour360Section } from "@/components/Tour360Section";
import { ProductsSection } from "@/components/ProductsSection";
import { HomepageNewsSection } from "@/components/HomepageNewsSection";
import { Footer } from "@/components/Footer";
import { getPublishedProducts, getPublishedTourScenes } from "@/lib/catalog";
import { getHomepageFeaturedNews } from "@/lib/news";
import { getRequestLocale } from "@/lib/i18n";

export default async function HomePage() {
  const locale = await getRequestLocale();
  const [products, scenes, featuredNews] = await Promise.all([
    getPublishedProducts(locale),
    getPublishedTourScenes(locale),
    getHomepageFeaturedNews(locale),
  ]);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header locale={locale} />
      <main className="flex-1">
        <HeroBanner locale={locale} />
        <StatsStrip locale={locale} />
        <Tour360Section scenes={scenes} locale={locale} />
        <ProductsSection products={products} locale={locale} />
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
