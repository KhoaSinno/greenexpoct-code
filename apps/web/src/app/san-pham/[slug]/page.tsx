import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ProductDetailView } from "@/components/ProductDetailView";
import { PRODUCTS } from "@/data/products";
import { getPublishedProductBySlug, getPublishedProducts } from "@/lib/catalog";
import { getRequestLocale } from "@/lib/i18n";
import { SITE_URL, buildAlternates, buildOgImageUrl, safeJsonLd } from "@/lib/seo";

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
  const ogImage =
    product.image && /^https?:\/\//i.test(product.image)
      ? product.image
      : buildOgImageUrl({ title: product.name, category: product.categoryLabel });

  return {
    title: `${product.name} — 3D · AR | CANTHO GREEN EXPO 2027`,
    description: product.summary,
    alternates: buildAlternates(`/san-pham/${product.slug}`),
    openGraph: {
      title: `${product.name} — CANTHO GREEN EXPO 2027`,
      description: product.summary,
      url: `${SITE_URL}/san-pham/${product.slug}`,
      locale: locale === "en" ? "en_US" : "vi_VN",
      images: [{ url: ogImage, width: 1200, height: 630, alt: product.name }],
    },
  };
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const [product, allProducts] = await Promise.all([
    getPublishedProductBySlug(slug, locale),
    getPublishedProducts(locale),
  ]);

  if (!product) {
    notFound();
  }

  const relatedProducts = allProducts
    .filter((p) => p.slug !== product.slug)
    .slice(0, 3);

  const productJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.summary,
      image: product.image ? [product.image] : undefined,
      category: product.categoryLabel,
      sku: product.traceabilityCode || product.slug,
      brand: {
        "@type": "Organization",
        name: product.producer || "CANTHO GREEN EXPO 2027",
      },
      url: `${SITE_URL}/san-pham/${product.slug}`,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: locale === "en" ? "Home" : "Trang chủ",
          item: SITE_URL,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: product.categoryLabel,
          item: `${SITE_URL}/#san-pham-3d`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: product.name,
          item: `${SITE_URL}/san-pham/${product.slug}`,
        },
      ],
    },
  ];

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(productJsonLd) }}
      />
      <Header locale={locale} />
      <ProductDetailView
        product={product}
        relatedProducts={relatedProducts}
        locale={locale}
      />
      <Footer locale={locale} />
    </div>
  );
}
