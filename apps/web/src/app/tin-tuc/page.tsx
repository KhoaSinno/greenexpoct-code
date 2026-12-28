import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewsPortalView } from "@/components/NewsPortalView";
import { getNewsPortalData } from "@/lib/news";
import { getRequestLocale } from "@/lib/i18n";
import { SITE_URL, buildAlternates, buildOgImageUrl } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const title =
    locale === "en"
      ? "News & Press Room — CANTHO GREEN EXPO 2027"
      : "Tin tức & Sự kiện — CANTHO GREEN EXPO 2027";
  const description =
    locale === "en"
      ? "Official newsroom of CANTHO GREEN EXPO 2027 covering green agriculture policies, enterprise innovation, OCOP exhibits, and Can Tho eco-tourism."
      : "Cổng thông tin chính thức CANTHO GREEN EXPO 2027: Chính sách nông nghiệp xanh, đổi mới sáng tạo doanh nghiệp, sản phẩm OCOP và du lịch sinh thái Cần Thơ.";

  return {
    title,
    description,
    alternates: buildAlternates("/tin-tuc"),
    openGraph: {
      title,
      description,
      type: "website",
      url: `${SITE_URL}/tin-tuc`,
      siteName: "CANTHO GREEN EXPO 2027",
      images: [
        {
          url: buildOgImageUrl({ title, category: "Tin tức & Sự kiện" }),
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

export default async function NewsPortalPage() {
  const locale = await getRequestLocale();
  const data = await getNewsPortalData(locale);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header locale={locale} />
      <NewsPortalView data={data} locale={locale} />
      <Footer locale={locale} />
    </div>
  );
}
