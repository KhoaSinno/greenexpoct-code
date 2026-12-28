import { prisma } from "@greenexpo/db";

const DEFAULT_CATEGORIES = [
  {
    slug: "chinh-sach-nong-nghiep",
    accentColor: "#105000",
    sortOrder: 1,
    vi: {
      name: "Chính sách & Nông nghiệp",
      description:
        "Thông tin chính sách, chỉ đạo của Bộ Nông nghiệp & Môi trường và UBND TP. Cần Thơ về nông nghiệp xanh.",
    },
    en: {
      name: "Policy & Agriculture",
      description:
        "Official policy updates from the Ministry of Agriculture and Can Tho City on green agriculture.",
    },
  },
  {
    slug: "doi-moi-sang-tao",
    accentColor: "#1d6f42",
    sortOrder: 2,
    vi: {
      name: "Đổi mới Sáng tạo",
      description:
        "Doanh nghiệp công nghệ xanh, chuyển đổi số, kinh tế tuần hoàn và khởi nghiệp ĐBSCL.",
    },
    en: {
      name: "Green Innovation",
      description:
        "Clean-tech enterprises, digital transformation, circular economy, and green startups.",
    },
  },
  {
    slug: "san-pham-doanh-nghiep",
    accentColor: "#a6650d",
    sortOrder: 3,
    vi: {
      name: "Sản phẩm Doanh nghiệp",
      description:
        "Câu chuyện sản phẩm OCOP, nông sản đạt chuẩn quốc tế và hiện vật trưng bày 3D/AR.",
    },
    en: {
      name: "Business & Exhibits",
      description:
        "OCOP stories, certified green agricultural products, and interactive 3D/AR exhibits.",
    },
  },
  {
    slug: "du-lich-dia-phuong",
    accentColor: "#2a8a55",
    sortOrder: 4,
    vi: {
      name: "Du lịch & Văn hóa",
      description:
        "Khám phá du lịch sinh thái miệt vườn, chợ nổi Cái Răng, di sản và ẩm thực Tây Đô.",
    },
    en: {
      name: "Tourism & Heritage",
      description:
        "Eco-tourism orchards, Cai Rang floating market, cultural heritage, and cuisine of Can Tho.",
    },
  },
  {
    slug: "su-kien-trien-lam",
    accentColor: "#b2432c",
    sortOrder: 5,
    vi: {
      name: "Sự kiện Triển lãm",
      description:
        "Lịch hội thảo, hoạt động đối ngoại và thông cáo báo chí CANTHO GREEN EXPO 2027.",
    },
    en: {
      name: "Expo Events",
      description:
        "Forum schedules, diplomatic delegations, and official press releases from CANTHO GREEN EXPO 2027.",
    },
  },
  {
    slug: "dich-vu-doi-tac",
    accentColor: "#5e6b60",
    sortOrder: 6,
    vi: {
      name: "Dịch vụ & Đối tác",
      description:
        "Thông tin doanh nghiệp đồng hành, giải pháp dịch vụ và đối tác triển lãm.",
    },
    en: {
      name: "Partners & Services",
      description:
        "Featured partner services, green finance, logistics solutions, and exhibition collaborators.",
    },
  },
] as const;

/**
 * Non-destructively ensures the 6 default bilingual categories exist when NewsCategory is empty.
 */
export async function ensureDefaultNewsCategories(): Promise<void> {
  const count = await prisma.newsCategory.count();
  if (count > 0) return;

  for (const cat of DEFAULT_CATEGORIES) {
    const row = await prisma.newsCategory.upsert({
      where: { slug: cat.slug },
      update: {},
      create: {
        slug: cat.slug,
        accentColor: cat.accentColor,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
    for (const locale of ["vi", "en"] as const) {
      await prisma.newsCategoryTranslation.upsert({
        where: { categoryId_locale: { categoryId: row.id, locale } },
        update: {},
        create: {
          categoryId: row.id,
          locale,
          name: cat[locale].name,
          description: cat[locale].description,
        },
      });
    }
  }
}
