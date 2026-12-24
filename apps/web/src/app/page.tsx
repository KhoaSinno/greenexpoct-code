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
      <Header />
      <main className="flex-1">
        <HeroBanner />
        <StatsStrip />
        <Tour360Section scenes={scenes} />
        <ProductsSection products={products} />
      </main>
      <Footer />
    </div>
  );
}
