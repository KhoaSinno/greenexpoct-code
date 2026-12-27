import { Header } from "@/components/Header";
import { HeroBanner } from "@/components/HeroBanner";
import { StatsStrip } from "@/components/StatsStrip";
import { Tour360Section } from "@/components/Tour360Section";
import { ProductsSection } from "@/components/ProductsSection";
import { Footer } from "@/components/Footer";
import { getPublishedProducts, getPublishedTourScenes } from "@/lib/catalog";
import { getRequestLocale } from "@/lib/i18n";

export default async function HomePage() {
  const locale = await getRequestLocale();
  const [products, scenes] = await Promise.all([
    getPublishedProducts(locale),
    getPublishedTourScenes(locale),
  ]);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header locale={locale} />
      <main className="flex-1">
        <HeroBanner locale={locale} />
        <StatsStrip locale={locale} />
        <Tour360Section scenes={scenes} locale={locale} />
        <ProductsSection products={products} locale={locale} />
      </main>
      <Footer locale={locale} />
    </div>
  );
}
