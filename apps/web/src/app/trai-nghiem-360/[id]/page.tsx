import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Tour360DetailView } from "@/components/Tour360DetailView";
import { TOUR_360_SCENES } from "@/data/site";
import {
  getPublishedProducts,
  getPublishedTourSceneById,
  getPublishedTourScenes,
} from "@/lib/catalog";
import { getRequestLocale } from "@/lib/i18n";
import { SITE_URL, buildAlternates, buildOgImageUrl, safeJsonLd } from "@/lib/seo";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  const scenes = await getPublishedTourScenes("vi").catch(() => TOUR_360_SCENES);
  return scenes.map((s) => ({ id: s.id }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const locale = await getRequestLocale();
  const scene = await getPublishedTourSceneById(id, locale);
  if (!scene) {
    return { title: "CANTHO GREEN EXPO 2027" };
  }
  const ogImage =
    scene.thumbnail && /^https?:\/\//i.test(scene.thumbnail)
      ? scene.thumbnail
      : buildOgImageUrl({ title: scene.title, category: "Tour 360° Cần Thơ" });

  return {
    title: `${scene.title} — Tour 360° | CANTHO GREEN EXPO 2027`,
    description: scene.description,
    alternates: buildAlternates(`/trai-nghiem-360/${scene.id}`),
    openGraph: {
      title: `${scene.title} — CANTHO GREEN EXPO 2027`,
      description: scene.description,
      url: `${SITE_URL}/trai-nghiem-360/${scene.id}`,
      locale: locale === "en" ? "en_US" : "vi_VN",
      images: [{ url: ogImage, width: 1200, height: 630, alt: scene.title }],
    },
  };
}

export default async function Tour360DetailPage({ params }: PageProps) {
  const { id } = await params;
  const locale = await getRequestLocale();
  const [scene, allScenes, allProducts] = await Promise.all([
    getPublishedTourSceneById(id, locale),
    getPublishedTourScenes(locale),
    getPublishedProducts(locale),
  ]);

  if (!scene) {
    notFound();
  }

  const tourJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "TouristAttraction",
      name: scene.title,
      description: scene.description,
      image: scene.thumbnail ? [scene.thumbnail] : undefined,
      url: `${SITE_URL}/trai-nghiem-360/${scene.id}`,
      address: {
        "@type": "PostalAddress",
        addressLocality: scene.location || "Cần Thơ",
        addressCountry: "VN",
      },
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
          name: "Tour 360° Cần Thơ",
          item: `${SITE_URL}/#tour-360`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: scene.title,
          item: `${SITE_URL}/trai-nghiem-360/${scene.id}`,
        },
      ],
    },
  ];

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(tourJsonLd) }}
      />
      <Header locale={locale} />
      <Tour360DetailView
        scene={scene}
        allScenes={allScenes}
        allProducts={allProducts}
        locale={locale}
      />
      <Footer locale={locale} />
    </div>
  );
}
