import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const DEFAULT_NEWS_CATEGORIES = [
  {
    slug: "chinh-sach-nong-nghiep",
    accentColor: "#105000",
    sortOrder: 1,
    vi: {
      name: "Chính sách & Nông nghiệp",
      description:
        "Thông tin chính sách, chỉ đạo của Bộ Nông nghiệp & Môi trường và UBND TP. Cần Thơ về nông nghiệp xanh, giảm phát thải.",
    },
    en: {
      name: "Policy & Agriculture",
      description:
        "Official policy updates from the Ministry of Agriculture and Can Tho City on green agriculture and low-emission farming.",
    },
  },
  {
    slug: "doi-moi-sang-tao",
    accentColor: "#1d6f42",
    sortOrder: 2,
    vi: {
      name: "Đổi mới Sáng tạo",
      description:
        "Doanh nghiệp công nghệ xanh, chuyển đổi số, kinh tế tuần hoàn và khởi nghiệp sáng tạo vùng ĐBSCL.",
    },
    en: {
      name: "Green Innovation",
      description:
        "Clean-tech enterprises, digital transformation, circular economy, and green startups across the Mekong Delta.",
    },
  },
  {
    slug: "san-pham-doanh-nghiep",
    accentColor: "#a6650d",
    sortOrder: 3,
    vi: {
      name: "Sản phẩm Doanh nghiệp",
      description:
        "Câu chuyện sản phẩm OCOP, nông sản đạt chuẩn quốc tế và hiện vật trưng bày 3D/AR tại triển lãm.",
    },
    en: {
      name: "Business & Exhibits",
      description:
        "OCOP stories, certified green agricultural products, and interactive 3D/AR exhibition showcases.",
    },
  },
  {
    slug: "du-lich-dia-phuong",
    accentColor: "#2a8a55",
    sortOrder: 4,
    vi: {
      name: "Du lịch & Văn hóa",
      description:
        "Khám phá du lịch sinh thái miệt vườn, chợ nổi Cái Răng, di sản văn hóa và ẩm thực đặc sắc Tây Đô.",
    },
    en: {
      name: "Tourism & Heritage",
      description:
        "Discover eco-tourism orchards, Cai Rang floating market, cultural heritage, and cuisine of Can Tho.",
    },
  },
  {
    slug: "su-kien-trien-lam",
    accentColor: "#b2432c",
    sortOrder: 5,
    vi: {
      name: "Sự kiện Triển lãm",
      description:
        "Lịch hội thảo, hoạt động đối ngoại, kết nối giao thương và thông cáo báo chí CANTHO GREEN EXPO 2027.",
    },
    en: {
      name: "Expo Events",
      description:
        "Forum schedules, diplomatic delegations, trade networking, and official press releases from CANTHO GREEN EXPO 2027.",
    },
  },
  {
    slug: "dich-vu-doi-tac",
    accentColor: "#5e6b60",
    sortOrder: 6,
    vi: {
      name: "Dịch vụ & Đối tác",
      description:
        "Thông tin doanh nghiệp đồng hành, giải pháp dịch vụ logistics, tài chính xanh và đối tác triển lãm.",
    },
    en: {
      name: "Partners & Services",
      description:
        "Featured partner services, green finance, logistics solutions, and exhibition collaborators.",
    },
  },
] as const;

const SAMPLE_ARTICLES = [
  {
    slug: "can-tho-day-manh-de-an-1-trieu-ha-lua-chat-luong-cao-phat-thai-thap",
    categorySlug: "chinh-sach-nong-nghiep",
    authorName: "Ban tổ chức CANTHO GREEN EXPO",
    sourceName: "Sở Nông nghiệp & Môi trường TP. Cần Thơ",
    isFeatured: true,
    isPinned: true,
    isSponsored: false,
    daysAgo: 1,
    vi: {
      title:
        "Cần Thơ đẩy mạnh Đề án 1 triệu ha lúa chất lượng cao, phát thải thấp hướng tới CANTHO GREEN EXPO 2027",
      excerpt:
        "Thành phố Cần Thơ phối hợp cùng Bộ Nông nghiệp và Môi trường mở rộng các vùng nguyên liệu lúa carbon thấp, ứng dụng tưới ngập khô xen kẽ và truy xuất nguồn gốc số cho toàn bộ chuỗi giá trị.",
      content:
        "<p>Thực hiện định hướng phát triển nông nghiệp sinh thái, bền vững của Chính phủ và Bộ Nông nghiệp và Môi trường, <strong>TP. Cần Thơ</strong> đang tăng tốc triển khai các mô hình canh tác lúa chất lượng cao gắn với giảm phát thải khí nhà kính tại các vùng trọng điểm.</p><h3>Ứng dụng đồng bộ công nghệ số và cơ giới hóa</h3><p>Các hợp tác xã tham gia đề án được tập huấn quy trình sạ cụm, quản lý nước tưới ngập khô xen kẽ (AWD) và thu gom rơm rạ làm phân hữu cơ tuần hoàn. Nhờ đó, lượng giống gieo sạ giảm trên 30%, chi phí phân bón tối ưu rõ rệt đồng thời nâng cao giá trị hạt gạo xuất khẩu.</p><h3>Điểm nhấn trưng bày tại CANTHO GREEN EXPO 2027</h3><p>Toàn bộ quy trình canh tác bền vững, dữ liệu đo đạc phát thải và các dòng sản phẩm nông nghiệp xanh tiêu biểu của Cần Thơ sẽ được số hóa trực quan bằng mô hình 3D tương tác và không gian tham quan 360° phục vụ đại biểu trong nước và quốc tế.</p>",
      tags: ["Nông nghiệp xanh", "Giảm phát thải", "Cần Thơ", "Chính sách"],
    },
    en: {
      title:
        "Can Tho Accelerates the One-Million-Hectare Low-Emission High-Quality Rice Program Ahead of CANTHO GREEN EXPO 2027",
      excerpt:
        "Can Tho City and the Ministry of Agriculture are expanding low-carbon rice cultivation zones with alternate wetting and drying irrigation and full digital traceability.",
      content:
        "<p>In alignment with Vietnam's national sustainable agriculture strategy, <strong>Can Tho City</strong> is accelerating low-emission, high-quality rice cultivation across key cooperatives in the Mekong Delta.</p><h3>Integrated Digital Farming and Circular Biomass</h3><p>Participating cooperatives adopt precision seeding, Alternate Wetting and Drying (AWD) water management, and circular straw composting—reducing seed usage by over 30% while strengthening export competitiveness.</p><h3>Featured Showcase at CANTHO GREEN EXPO 2027</h3><p>These sustainable farming models and certified green products will be presented through interactive 3D exhibits and 360° virtual tours for international delegates and trade partners.</p>",
      tags: ["Green Agriculture", "Low Emission", "Can Tho", "Policy"],
    },
  },
  {
    slug: "doanh-nghiep-dbscl-tien-phong-chuyen-doi-so-va-kinh-te-tuan-hoan",
    categorySlug: "doi-moi-sang-tao",
    authorName: "Phóng viên Kinh tế Xanh",
    sourceName: "CANTHO GREEN EXPO 2027",
    isFeatured: false,
    isPinned: true,
    isSponsored: false,
    daysAgo: 2,
    vi: {
      title:
        "Doanh nghiệp ĐBSCL tiên phong chuyển đổi số và kinh tế tuần hoàn trong chế biến nông sản",
      excerpt:
        "Nhiều doanh nghiệp khởi nghiệp sáng tạo tại Cần Thơ đã biến phụ phẩm nông nghiệp như vỏ trấu, xơ dừa, bã mía thành vật liệu sinh học và năng lượng sạch đạt chuẩn xuất khẩu.",
      content:
        "<p>Làn sóng <strong>đổi mới sáng tạo xanh</strong> tại Đồng bằng sông Cửu Long đang tạo ra bước chuyển mạnh mẽ từ sản xuất thô sang chế biến sâu và tuần hoàn phụ phẩm.</p><h3>Tối ưu giá trị từ phụ phẩm bản địa</h3><p>Các mô hình nhà máy sử dụng năng lượng mặt trời áp mái kết hợp cảm biến IoT giám sát độ ẩm, truy xuất lô hàng theo thời gian thực giúp doanh nghiệp dễ dàng đáp ứng các tiêu chuẩn khắt khe của thị trường châu Âu và Nhật Bản.</p>",
      tags: ["Đổi mới sáng tạo", "Kinh tế tuần hoàn", "Chuyển đổi số"],
    },
    en: {
      title:
        "Mekong Delta Enterprises Pioneer Digital Transformation and Circular Agro-Processing",
      excerpt:
        "Innovative startups in Can Tho are transforming rice husks, coconut fiber, and agricultural by-products into export-grade biomaterials and clean energy.",
      content:
        "<p>A wave of <strong>green innovation</strong> across the Mekong Delta is shifting regional enterprises from raw exports toward high-value circular processing.</p><h3>Unlocking Value from Local By-Products</h3><p>By pairing rooftop solar systems with IoT moisture sensors and real-time traceability, local businesses are meeting strict sustainability benchmarks in European and Japanese markets.</p>",
      tags: ["Green Innovation", "Circular Economy", "Digital Transformation"],
    },
  },
  {
    slug: "san-pham-ocop-can-tho-len-khong-gian-trung-bay-so-3d-ar",
    categorySlug: "san-pham-doanh-nghiep",
    authorName: "Ban Biên tập Triển lãm",
    sourceName: "CANTHO GREEN EXPO 2027",
    isFeatured: false,
    isPinned: false,
    isSponsored: false,
    daysAgo: 3,
    vi: {
      title:
        "Sản phẩm OCOP và thủ công mỹ nghệ Cần Thơ bước lên không gian trưng bày số 3D · AR",
      excerpt:
        "Khách tham quan chỉ cần quét mã QR để xoay ngắm trực quan từng đường nét sản phẩm 3D, đặt thử thực tế tăng cường AR ngay tại nhà và nghe thuyết minh song ngữ Việt – Anh.",
      content:
        "<p>Tại <strong>CANTHO GREEN EXPO 2027</strong>, các sản phẩm đặc trưng của doanh nghiệp và hợp tác xã địa phương được số hóa thành mô hình 3D độ nét cao, giúp nâng tầm trải nghiệm xúc tiến thương mại.</p><h3>Kết nối giao thương không khoảng cách</h3><p>Đối tác quốc tế có thể kiểm tra thông tin nguồn gốc, chứng nhận VietGAP/OCOP và liên hệ trực tiếp đơn vị sản xuất ngay trên nền tảng triển lãm số.</p>",
      tags: ["OCOP Cần Thơ", "Sản phẩm 3D", "Xúc tiến thương mại"],
    },
    en: {
      title:
        "Can Tho OCOP and Eco-Craft Exhibits Go Interactive in 3D & AR Digital Showcases",
      excerpt:
        "Visitors can scan a QR code to inspect ultra-sharp 3D exhibits, preview items in Augmented Reality, and listen to bilingual Vietnamese-English narration.",
      content:
        "<p>At <strong>CANTHO GREEN EXPO 2027</strong>, flagship local OCOP products and green crafts are digitized into interactive 3D models to elevate trade promotion.</p><h3>Borderless Trade Discovery</h3><p>International buyers can inspect origin traceability, VietGAP/OCOP certifications, and producer profiles directly from any smartphone or desktop.</p>",
      tags: ["Can Tho OCOP", "3D Exhibits", "Trade Promotion"],
    },
  },
  {
    slug: "du-lich-sinh-thai-miet-vuon-phong-dien-va-cho-noi-cai-rang-qua-goc-nhin-360",
    categorySlug: "du-lich-dia-phuong",
    authorName: "Chuyên mục Du lịch Tây Đô",
    sourceName: "Trung tâm Xúc tiến Du lịch Cần Thơ",
    isFeatured: false,
    isPinned: false,
    isSponsored: false,
    daysAgo: 4,
    vi: {
      title:
        "Khám phá du lịch sinh thái miệt vườn Phong Điền và chợ nổi Cái Răng qua góc nhìn 360°",
      excerpt:
        "Hành trình số hóa các điểm đến biểu tượng của Cần Thơ mở ra cách tiếp cận mới đầy sống động cho du khách quốc tế trước khi đặt chân tới miền Tây sông nước.",
      content:
        "<p>Từ nhịp sống thương hồ sớm mai tại <strong>chợ nổi Cái Răng</strong> đến những vườn cây ăn trái trù phú ở <strong>Phong Điền</strong>, vẻ đẹp bản địa của Cần Thơ nay được tái hiện sắc nét trong không gian tham quan toàn cảnh 360°.</p><h3>Gắn kết du lịch xanh với bảo tồn văn hóa</h3><p>Mô hình du lịch cộng đồng giảm rác thải nhựa, ưu tiên phương tiện thân thiện môi trường đang trở thành điểm sáng thu hút du khách châu Âu, Hàn Quốc và Nhật Bản.</p>",
      tags: ["Du lịch Cần Thơ", "Chợ nổi Cái Răng", "Du lịch sinh thái"],
    },
    en: {
      title:
        "Exploring Phong Dien Eco-Orchards and Cai Rang Floating Market in 360°",
      excerpt:
        "Digitizing Can Tho's iconic waterways and orchard gardens offers international travelers an immersive preview of the Mekong Delta's eco-tourism heritage.",
      content:
        "<p>From sunrise river trade at <strong>Cai Rang Floating Market</strong> to lush fruit orchards in <strong>Phong Dien</strong>, Can Tho's living heritage is now accessible through high-definition 360° virtual tours.</p><h3>Sustainable Community Tourism</h3><p>Plastic-free community tours and green river transport are positioning Can Tho as a premier sustainable destination in Southeast Asia.</p>",
      tags: ["Can Tho Tourism", "Cai Rang", "Eco-Tourism"],
    },
  },
  {
    slug: "thong-bao-lich-hoi-thao-quoc-te-va-don-doan-ngoai-giao-cantho-green-expo-2027",
    categorySlug: "su-kien-trien-lam",
    authorName: "Ban tổ chức CANTHO GREEN EXPO",
    sourceName: "Thông cáo báo chí",
    isFeatured: false,
    isPinned: false,
    isSponsored: false,
    daysAgo: 5,
    vi: {
      title:
        "Thông báo chuỗi hội thảo quốc tế và chương trình kết nối giao thương tại CANTHO GREEN EXPO 2027",
      excerpt:
        "Triển lãm quy tụ các cơ quan quản lý, viện nghiên cứu, đoàn ngoại giao và hơn 200 doanh nghiệp xanh cùng thảo luận về nông nghiệp bền vững và thị trường tín chỉ carbon.",
      content:
        "<p><strong>CANTHO GREEN EXPO 2027</strong> sẽ chính thức tổ chức chuỗi phiên tọa đàm chuyên sâu với sự tham dự của đại diện các bộ ngành, tổ chức quốc tế và cộng đồng doanh nghiệp.</p><h3>Các chủ đề trọng tâm</h3><ul><li>Phát triển chuỗi giá trị lúa gạo phát thải thấp ĐBSCL</li><li>Tài chính xanh và cơ hội tiếp cận thị trường tín chỉ carbon</li><li>Ứng dụng công nghệ 3D/AR trong xúc tiến thương mại nông sản</li></ul>",
      tags: ["Sự kiện", "Hội thảo quốc tế", "CANTHO GREEN EXPO 2027"],
    },
    en: {
      title:
        "International Forums and Trade Networking Schedule Announced for CANTHO GREEN EXPO 2027",
      excerpt:
        "The exhibition brings together policymakers, research institutes, diplomatic delegations, and over 200 green enterprises to advance sustainable agriculture and carbon markets.",
      content:
        "<p><strong>CANTHO GREEN EXPO 2027</strong> will host a series of high-level forums featuring ministries, international organizations, and business leaders.</p><h3>Key Forum Tracks</h3><ul><li>Scaling low-emission rice value chains in the Mekong Delta</li><li>Green finance and carbon credit market readiness</li><li>Leveraging 3D/AR digital showcases for agro-trade promotion</li></ul>",
      tags: ["Events", "International Forum", "CANTHO GREEN EXPO 2027"],
    },
  },
  {
    slug: "giai-phap-logistics-lanh-xanh-ho-tro-doanh-nghiep-xuat-khau-nong-san-can-tho",
    categorySlug: "dich-vu-doi-tac",
    authorName: "Thông tin Đối tác",
    sourceName: "Đối tác đồng hành triển lãm",
    isFeatured: false,
    isPinned: false,
    isSponsored: true,
    daysAgo: 6,
    vi: {
      title:
        "Giải pháp logistics chuỗi lạnh xanh đồng hành cùng doanh nghiệp xuất khẩu nông sản Cần Thơ",
      excerpt:
        "Hệ thống kho lạnh sử dụng năng lượng tái tạo và giám sát nhiệt độ tự động giúp kéo dài thời gian bảo quản trái cây tươi ĐBSCL khi xuất khẩu đường biển.",
      content:
        "<p>Trong khuôn khổ các dịch vụ hỗ trợ doanh nghiệp tham gia <strong>CANTHO GREEN EXPO 2027</strong>, mạng lưới logistics chuỗi lạnh xanh mang đến giải pháp tối ưu chi phí bảo quản và giảm thất thoát sau thu hoạch.</p><h3>Tiêu chuẩn minh bạch toàn hành trình</h3><p>Mỗi container xuất khẩu đều tích hợp cảm biến theo dõi nhiệt độ liên tục, hỗ trợ doanh nghiệp dễ dàng xuất trình hồ sơ chất lượng cho nhà nhập khẩu quốc tế.</p>",
      tags: ["Logistics xanh", "Dịch vụ doanh nghiệp", "Xuất khẩu"],
    },
    en: {
      title:
        "Green Cold-Chain Logistics Solutions Supporting Can Tho Agricultural Exporters",
      excerpt:
        "Renewable-powered cold storage and automated temperature monitoring help extend shelf life for Mekong Delta fresh produce during maritime export.",
      content:
        "<p>As part of partner services supporting exhibitors at <strong>CANTHO GREEN EXPO 2027</strong>, green cold-chain logistics providers are helping exporters reduce post-harvest losses and optimize shipping costs.</p><h3>End-to-End Quality Transparency</h3><p>Continuous thermal sensors across export containers give international importers verifiable cold-chain compliance from orchard to port.</p>",
      tags: ["Green Logistics", "Partner Services", "Export"],
    },
  },
];

async function main() {
  console.log("Seeding News Categories & Sample Articles (non-destructive)...");

  const categoryIdBySlug = new Map<string, string>();

  for (const cat of DEFAULT_NEWS_CATEGORIES) {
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
    categoryIdBySlug.set(cat.slug, row.id);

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
  console.log(`- Ensured ${DEFAULT_NEWS_CATEGORIES.length} bilingual news categories.`);

  const existingArticles = await prisma.newsArticle.count();
  if (existingArticles > 0) {
    console.log(
      `- NewsArticle already has ${existingArticles} records. Skipping sample articles.`
    );
    return;
  }

  for (const item of SAMPLE_ARTICLES) {
    const categoryId = categoryIdBySlug.get(item.categorySlug);
    if (!categoryId) continue;

    const publishedAt = new Date(Date.now() - item.daysAgo * 24 * 60 * 60 * 1000);
    const article = await prisma.newsArticle.upsert({
      where: { slug: item.slug },
      update: {},
      create: {
        slug: item.slug,
        categoryId,
        coverKey: "",
        authorName: item.authorName,
        sourceName: item.sourceName,
        status: "PUBLISHED",
        isFeatured: item.isFeatured,
        isPinned: item.isPinned,
        isSponsored: item.isSponsored,
        publishedAt,
      },
    });

    for (const locale of ["vi", "en"] as const) {
      const t = item[locale];
      await prisma.newsArticleTranslation.upsert({
        where: { articleId_locale: { articleId: article.id, locale } },
        update: {},
        create: {
          articleId: article.id,
          locale,
          title: t.title,
          excerpt: t.excerpt,
          content: t.content,
          seoTitle: "",
          seoDescription: "",
          tags: t.tags,
        },
      });
    }
  }
  console.log(`- Seeded ${SAMPLE_ARTICLES.length} bilingual sample news articles.`);
}

main()
  .catch((err) => {
    console.error("News seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
