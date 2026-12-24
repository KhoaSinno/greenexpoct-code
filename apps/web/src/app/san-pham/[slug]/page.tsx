import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ProductDetailView } from "@/components/ProductDetailView";
import { PRODUCTS } from "@/data/products";
import { getPublishedProductBySlug, getPublishedProducts } from "@/lib/catalog";
import { getRequestLocale } from "@/lib/i18n";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const products = await getPublishedProducts("vi").catch(() => PRODUCTS);
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const product = await getPublishedProductBySlug(slug, locale);
  if (!product) {
    return { title: "CANTHO GREEN EXPO 2027" };
  }
  return {
    title: `${product.name} — 3D · AR | CANTHO GREEN EXPO 2027`,
    description: product.summary,
  };
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const product = await getPublishedProductBySlug(slug, locale);

  if (!product) {
    notFound();
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header locale={locale} />
      <ProductDetailView product={product} />
      <Footer />
    </div>
  );
}
