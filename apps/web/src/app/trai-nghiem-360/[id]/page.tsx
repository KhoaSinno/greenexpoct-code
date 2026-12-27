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
  return {
    title: `${scene.title} — Tour 360° | CANTHO GREEN EXPO 2027`,
    description: scene.description,
    openGraph: {
      title: `${scene.title} — CANTHO GREEN EXPO 2027`,
      description: scene.description,
      locale: locale === "en" ? "en_US" : "vi_VN",
      images: scene.thumbnail ? [{ url: scene.thumbnail }] : undefined,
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

  return (
    <div className="flex min-h-[100dvh] flex-col">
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
