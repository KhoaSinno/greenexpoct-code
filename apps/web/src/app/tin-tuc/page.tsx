import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewsPortalView } from "@/components/NewsPortalView";
import { getNewsPortalData } from "@/lib/news";
import { getRequestLocale } from "@/lib/i18n";

const SITE_URL = (
  process.env.SITE_URL || "https://canthogreenexpo.com"
).replace(/\/+$/, "");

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
    alternates: { canonical: `${SITE_URL}/tin-tuc` },
    openGraph: {
      title,
      description,
      type: "website",
      url: `${SITE_URL}/tin-tuc`,
      siteName: "CANTHO GREEN EXPO 2027",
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
