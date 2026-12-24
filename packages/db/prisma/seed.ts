import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const KHRONOS_CDN =
  "https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models";

interface SeedProduct {
  slug: string;
  category: "craft" | "agri" | "heritage" | "eco";
  categoryColor: string;
  traceabilityCode: string;
  posterKey: string;
  glbMasterKey: string;
  glbMeta: Record<string, unknown>;
  vi: {
    name: string;
    categoryLabel: string;
    origin: string;
    verifiedLabel: string;
    summary: string;
    story: string;
    producer: string;
    moq: string;
    certification: string;
    ttsScript: string;
    traceabilitySteps: { step: string; detail: string }[];
  };
  en: {
    name: string;
    categoryLabel: string;
    origin: string;
    verifiedLabel: string;
    summary: string;
    story: string;
    producer: string;
    moq: string;
    certification: string;
    ttsScript: string;
    traceabilitySteps: { step: string; detail: string }[];
  };
}

const SEED_PRODUCTS: SeedProduct[] = [
  {
    slug: "chau-cay-kieng-sinh-thai-phong-dien",
    category: "agri",
    categoryColor: "var(--orn)",
    traceabilityCode: "CTGE-2027-K1-01",
    posterKey: "/images/prod-cay-kieng.webp",
    glbMasterKey: `${KHRONOS_CDN}/DiffuseTransmissionPlant/glTF-Binary/DiffuseTransmissionPlant.glb`,
    glbMeta: { dimensions: "28 cm × 42 cm", format: "Mobile & Desktop" },
    vi: {
      name: "Chậu Cây Kiểng Sinh Thái Miệt Vườn Phong Điền",
      categoryLabel: "Nông nghiệp xanh",
      origin: "Huyện Phong Điền, TP. Cần Thơ",
      verifiedLabel: "Vườn ươm VietGAP",
      summary:
        "Chậu cây kiểng lá xanh trồng trong nhà lưới sinh thái Phong Điền, tái hiện chân thực từng gân lá mỏng xuyên sáng dưới ánh nắng tự nhiên.",
      story:
        "Được ươm trồng trực tiếp bằng giá thể xơ dừa hữu cơ và hệ thống tưới tiết kiệm nước. Cây kiểng lá sinh thái có khả năng thanh lọc không khí trong nhà, dễ chăm sóc và đi kèm chậu đất nung mộc mạc mang đậm hơi thở miệt vườn Cần Thơ.",
      producer: "Vườn Ươm Sinh Thái Phong Điền",
      moq: "30 chậu / đơn hàng cảnh quan",
      certification: "VietGAP · Giá thể hữu cơ 100%",
      ttsScript:
        "Chào mừng quý vị đến với Chậu Cây Kiểng Sinh Thái Miệt Vườn Phong Điền tại Triển lãm Can Tho Green Expo 2027. Sản phẩm được ươm trồng trong nhà lưới hữu cơ bằng giá thể xơ dừa sạch, nổi bật với tán lá xanh mướt xuyên sáng tự nhiên.",
      traceabilitySteps: [
        { step: "Nhân giống sạch", detail: "Tuyển chọn cây giống khỏe mạnh tại nhà lưới Phong Điền" },
        { step: "Giá thể hữu cơ", detail: "Sử dụng mụn dừa và phân trùn quế bản địa ĐBSCL" },
        { step: "Tưới tiết kiệm nước", detail: "Tưới nhỏ giọt tự động, giảm 40% lượng nước tiêu thụ" },
      ],
    },
    en: {
      name: "Phong Dien Ecological Foliage Plant",
      categoryLabel: "Green Agriculture",
      origin: "Phong Dien District, Can Tho City",
      verifiedLabel: "VietGAP Nursery",
      summary:
        "Eco-cultivated ornamental foliage grown in Phong Dien organic greenhouses, faithfully showcasing translucent leaf veins under natural light.",
      story:
        "Cultivated using 100% organic coco-coir substrate and precision drip irrigation. This air-purifying foliage plant pairs effortless indoor care with a handcrafted terracotta pot reflecting the lush garden heritage of Can Tho.",
      producer: "Phong Dien Eco Nursery",
      moq: "30 pots / landscape order",
      certification: "VietGAP · 100% Organic Substrate",
      ttsScript:
        "Welcome to the Phong Dien Ecological Foliage Plant at Can Tho Green Expo 2027. Grown in organic greenhouses with sustainable coco-coir substrate, it highlights translucent tropical foliage. Tap View in 3D or AR to preview it in your own space.",
      traceabilitySteps: [
        { step: "Clean Propagation", detail: "Selected healthy cultivars at Phong Dien Eco Nursery" },
        { step: "Organic Substrate", detail: "Mekong Delta coco-coir and vermicompost blend" },
        { step: "Smart Irrigation", detail: "Automated drip watering reducing water use by 40%" },
      ],
    },
  },
  {
    slug: "khay-may-tre-dan-nong-san-xanh",
    category: "agri",
    categoryColor: "var(--orn)",
    traceabilityCode: "CTGE-2027-K1-02",
    posterKey: "/images/prod-may-tre.webp",
    glbMasterKey: `${KHRONOS_CDN}/ClearcoatWicker/glTF-Binary/ClearcoatWicker.glb`,
    glbMeta: { dimensions: "36 cm × 24 cm × 9 cm", format: "Mobile & Desktop" },
    vi: {
      name: "Khay Mây Tre Đan Thủ Công Nông Sản Xanh",
      categoryLabel: "Bao bì xanh OCOP",
      origin: "Phong Điền & Bình Thủy, TP. Cần Thơ",
      verifiedLabel: "OCOP 4 Sao",
      summary:
        "Khay mây tre đan thủ công phủ dầu bóng tự nhiên dùng trưng bày nông sản sạch, thay thế hoàn toàn khay nhựa dùng một lần.",
      story:
        "Từng nan mây tre được nghệ nhân Cần Thơ chuốt mịn, đan mắt đều tay và phủ lớp dầu thực vật chống ẩm mốc tự nhiên, đạt thẩm mỹ cao cho các giỏ quà OCOP xuất khẩu.",
      producer: "HTX Mây Tre Đan Sinh Thái Tây Đô",
      moq: "100 sản phẩm / đơn hàng",
      certification: "OCOP 4 Sao · Không nhựa 100%",
      ttsScript:
        "Đây là Khay Mây Tre Đan Thủ Công Nông Sản Xanh, sản phẩm thủ công 100% không nhựa từ Hợp tác xã Tây Đô, Cần Thơ.",
      traceabilitySteps: [
        { step: "Nguyên liệu bền vững", detail: "Thu hoạch tre mây tái tạo vùng Tây Nam Bộ" },
        { step: "Đan thủ công", detail: "Nghệ nhân đan mắt cáo chắc chắn, chịu lực tốt" },
        { step: "Phủ dầu sinh thái", detail: "Chống ẩm mốc tự nhiên, an toàn tiếp xúc thực phẩm" },
      ],
    },
    en: {
      name: "Handwoven Bamboo & Rattan Eco Tray",
      categoryLabel: "Green OCOP Packaging",
      origin: "Phong Dien & Binh Thuy, Can Tho City",
      verifiedLabel: "OCOP 4-Star",
      summary:
        "Artisanal handwoven bamboo and rattan tray finished with natural plant oil, replacing single-use plastic in fresh produce display.",
      story:
        "Each strip of sustainably harvested Mekong bamboo is finely smoothed, tightly woven by local artisans, and sealed with food-safe botanical oil for export-grade eco gift hampers.",
      producer: "Tay Do Ecological Rattan Cooperative",
      moq: "100 units / order",
      certification: "OCOP 4-Star · 100% Plastic-Free",
      ttsScript:
        "Presenting the Handwoven Bamboo and Rattan Eco Tray from Can Tho. Crafted completely plastic-free by Mekong Delta artisans with a natural plant-oil finish.",
      traceabilitySteps: [
        { step: "Sustainable Harvest", detail: "Renewable bamboo and rattan sourced in the Mekong Delta" },
        { step: "Artisan Weaving", detail: "Precision hand-weaving for durability and ventilation" },
        { step: "Botanical Finish", detail: "Food-safe natural oil coating against humidity" },
      ],
    },
  },
  {
    slug: "lo-hoa-nghe-thuat-lang-hoa-mien-tay",
    category: "eco",
    categoryColor: "var(--forest)",
    traceabilityCode: "CTGE-2027-K2-01",
    posterKey: "/images/prod-lo-hoa.webp",
    glbMasterKey: `${KHRONOS_CDN}/GlassVaseFlowers/glTF-Binary/GlassVaseFlowers.glb`,
    glbMeta: { dimensions: "22 cm × 38 cm", format: "Mobile & Desktop" },
    vi: {
      name: "Lọ Hoa Nghệ Thuật Làng Hoa Miền Tây",
      categoryLabel: "Cảnh quan & Làng hoa",
      origin: "Làng hoa Phó Thọ – Bà Bộ, TP. Cần Thơ",
      verifiedLabel: "Làng nghề tiêu biểu",
      summary:
        "Bình thủy tinh tái chế trong suốt kết hợp hoa tươi đặc trưng làng hoa Cần Thơ, tôn vinh vẻ đẹp thanh lịch của không gian sống xanh.",
      story:
        "Kết hợp kỹ thuật thổi thủy tinh tái chế thân thiện môi trường và nghệ thuật cắm hoa truyền thống vùng sông nước Tây Đô.",
      producer: "Tổ Hợp Tác Làng Hoa Bà Bộ",
      moq: "20 bộ / đơn hàng trưng bày",
      certification: "Thủy tinh tái chế · Hoa trồng chuẩn sạch",
      ttsScript:
        "Mời quý vị chiêm ngưỡng Lọ Hoa Nghệ Thuật Làng Hoa Miền Tây, kết hợp bình thủy tinh tái chế trong suốt cùng sắc hoa rực rỡ từ Làng hoa Bà Bộ, Cần Thơ.",
      traceabilitySteps: [
        { step: "Thủy tinh tái chế", detail: "Chế tác thủ công tạo độ trong suốt tự nhiên" },
        { step: "Tuyển hoa làng nghề", detail: "Thu hoạch sáng sớm tại Làng hoa Bà Bộ, Cần Thơ" },
      ],
    },
    en: {
      name: "Mekong Flower Village Artistic Glass Vase",
      categoryLabel: "Landscape & Floriculture",
      origin: "Pho Tho – Ba Bo Flower Village, Can Tho",
      verifiedLabel: "Signature Craft Village",
      summary:
        "Recycled crystal-clear glass vase arranged with vibrant blooms from Can Tho's heritage flower village.",
      story:
        "Blending eco-friendly recycled glassblowing with floral artistry from the iconic riverine flower gardens of Can Tho.",
      producer: "Ba Bo Flower Village Cooperative",
      moq: "20 sets / exhibition order",
      certification: "Recycled Glass · Clean Floriculture",
      ttsScript:
        "Discover the Mekong Flower Village Artistic Glass Vase, pairing recycled hand-blown glass with fresh seasonal blooms from Ba Bo Flower Village in Can Tho.",
      traceabilitySteps: [
        { step: "Recycled Glass", detail: "Hand-shaped recycled glass with luminous clarity" },
        { step: "Morning Harvest", detail: "Freshly cut blooms from Ba Bo Flower Village" },
      ],
    },
  },
  {
    slug: "den-bao-thuong-ho-cai-rang",
    category: "heritage",
    categoryColor: "var(--agri)",
    traceabilityCode: "CTGE-2027-K2-02",
    posterKey: "/images/prod-den-bao.webp",
    glbMasterKey: `${KHRONOS_CDN}/AnisotropyBarnLamp/glTF-Binary/AnisotropyBarnLamp.glb`,
    glbMeta: { dimensions: "18 cm × 32 cm", format: "Mobile & Desktop" },
    vi: {
      name: "Đèn Bão Thương Hồ Chợ Nổi Cái Răng",
      categoryLabel: "Di sản Tây Đô",
      origin: "Quận Cái Răng, TP. Cần Thơ",
      verifiedLabel: "Di sản văn hóa sông nước",
      summary:
        "Mẫu đèn bão kim loại cổ điển gợi nhớ ánh đèn ghe thương hồ lúc bình minh trên Chợ nổi Cái Răng, kết hợp công nghệ chiếu sáng LED tiết kiệm năng lượng.",
      story:
        "Lấy cảm hứng từ ngọn đèn treo mũi ghe của thương nhân miền Tây, phiên bản triển lãm sử dụng vỏ kim loại phay xước bền bỉ cùng lõi LED năng lượng mặt trời.",
      producer: "Xưởng Thủ Công Mỹ Nghệ Sông Hậu",
      moq: "50 chiếc / đơn hàng",
      certification: "LED tiết kiệm năng lượng · Thiết kế di sản",
      ttsScript:
        "Đèn Bão Thương Hồ Chợ Nổi Cái Răng tái hiện ký ức ánh sáng bình minh trên sông Cần Thơ với thân kim loại tinh xảo và công nghệ chiếu sáng xanh.",
      traceabilitySteps: [
        { step: "Cảm hứng Chợ nổi", detail: "Thiết kế mô phỏng đèn mũi ghe thương hồ Cái Răng" },
        { step: "Chiếu sáng xanh", detail: "Tích hợp lõi LED công suất thấp bền bỉ ngoài trời" },
      ],
    },
    en: {
      name: "Cai Rang Floating Market Heritage Lantern",
      categoryLabel: "Tay Do Heritage",
      origin: "Cai Rang District, Can Tho City",
      verifiedLabel: "Riverine Cultural Heritage",
      summary:
        "Classic brushed-metal storm lantern inspired by dawn merchant boats on Cai Rang Floating Market, upgraded with energy-saving LED illumination.",
      story:
        "Paying tribute to the iconic bow lanterns of Mekong river traders, this exhibition piece combines finely brushed metalwork with low-energy solar-ready LED lighting.",
      producer: "Hau River Heritage Craft Studio",
      moq: "50 units / order",
      certification: "Energy-Saving LED · Heritage Design",
      ttsScript:
        "The Cai Rang Floating Market Heritage Lantern evokes dawn along the Can Tho river, uniting brushed-metal craftsmanship with sustainable LED lighting.",
      traceabilitySteps: [
        { step: "Floating Market Motif", detail: "Inspired by traditional Cai Rang riverboat lanterns" },
        { step: "Green Illumination", detail: "High-efficiency weather-resistant LED core" },
      ],
    },
  },
  {
    slug: "tach-tra-su-miet-vuon-tay-do",
    category: "craft",
    categoryColor: "var(--craft)",
    traceabilityCode: "CTGE-2027-K3-01",
    posterKey: "/images/prod-tach-tra.webp",
    glbMasterKey: `${KHRONOS_CDN}/DiffuseTransmissionTeacup/glTF-Binary/DiffuseTransmissionTeacup.glb`,
    glbMeta: { dimensions: "11 cm × 9 cm", format: "Mobile & Desktop" },
    vi: {
      name: "Tách Trà Sứ Thấu Quang Miệt Vườn Tây Đô",
      categoryLabel: "Trà đạo & Mỹ nghệ",
      origin: "Quận Ninh Kiều, TP. Cần Thơ",
      verifiedLabel: "Thủ công tinh xảo",
      summary:
        "Tách trà sứ mỏng thấu quang nhẹ nhàng trong không gian thưởng trà xanh miệt vườn, giữ trọn hương thơm trà sen và trà thảo mộc ĐBSCL.",
      story:
        "Nung ở nhiệt độ cao tạo nên thành sứ thanh mảnh, mịn bóng và an toàn tuyệt đối cho sức khỏe, mang phong thái tiếp khách trang trọng của sự kiện đối ngoại Cần Thơ.",
      producer: "Làng Gốm Sứ Nghệ Thuật Tây Đô",
      moq: "60 bộ / quà tặng đối ngoại",
      certification: "Sứ không chì · Quà tặng ngoại giao",
      ttsScript:
        "Tách Trà Sứ Thấu Quang Miệt Vườn Tây Đô là tặng phẩm thủ công tinh xảo với lớp men sứ mỏng nhẹ, tôn vinh nét văn hóa thưởng trà thanh tao của người Cần Thơ.",
      traceabilitySteps: [
        { step: "Đất sét tinh lọc", detail: "Tuyển chọn cao lanh tinh khiết không tạp chất" },
        { step: "Nung nhiệt độ cao", detail: "Đạt độ thấu quang tinh tế và an toàn thực phẩm" },
      ],
    },
    en: {
      name: "Tay Do Translucent Porcelain Teacup",
      categoryLabel: "Tea Culture & Crafts",
      origin: "Ninh Kieu District, Can Tho City",
      verifiedLabel: "Fine Craftsmanship",
      summary:
        "Delicate translucent porcelain teacup designed for lotus and herbal teas of the Mekong Delta.",
      story:
        "High-fired for luminous thinness and lead-free purity, embodying the warm diplomatic hospitality of Can Tho.",
      producer: "Tay Do Fine Ceramics Studio",
      moq: "60 sets / diplomatic gifting",
      certification: "Lead-Free Porcelain · Diplomatic Gift",
      ttsScript:
        "The Tay Do Translucent Porcelain Teacup celebrates Can Tho's refined tea hospitality with delicate high-fired craftsmanship.",
      traceabilitySteps: [
        { step: "Refined Kaolin", detail: "Purified natural clay body" },
        { step: "High-Temperature Firing", detail: "Translucent finish, 100% lead-free glaze" },
      ],
    },
  },
  {
    slug: "tuong-rong-ngoc-my-nghe-cuu-long",
    category: "heritage",
    categoryColor: "var(--agri)",
    traceabilityCode: "CTGE-2027-K3-02",
    posterKey: "/images/prod-tuong-rong.webp",
    glbMasterKey: `${KHRONOS_CDN}/DragonAttenuation/glTF-Binary/DragonAttenuation.glb`,
    glbMeta: { dimensions: "34 cm × 24 cm × 18 cm", format: "Mobile & Desktop" },
    vi: {
      name: "Tượng Rồng Ngọc Mỹ Nghệ Cửu Long",
      categoryLabel: "Di sản Tây Đô",
      origin: "TP. Cần Thơ · Vùng Đồng bằng sông Cửu Long",
      verifiedLabel: "Tác phẩm trưng bày đặc biệt",
      summary:
        "Tác phẩm điêu khắc Rồng Ngọc tượng trưng cho chín nhánh sông Cửu Long trù phú, nổi bật với hiệu ứng tán sắc ánh sáng qua lớp ngọc xanh lục bảo.",
      story:
        "Biểu tượng cho khát vọng phát triển xanh và thịnh vượng của Đồng bằng sông Cửu Long hướng tới Triển lãm Quốc tế Can Tho Green Expo 2027.",
      producer: "Hội Nghệ Nhân Mỹ Nghệ Cửu Long",
      moq: "Phiên bản trưng bày & quà tặng cấp cao",
      certification: "Tác phẩm độc bản triển lãm",
      ttsScript:
        "Tượng Rồng Ngọc Mỹ Nghệ Cửu Long là biểu tượng cho chín nhánh sông trù phú và khát vọng phát triển bền vững của vùng Đồng bằng sông Cửu Long.",
      traceabilitySteps: [
        { step: "Phác thảo biểu tượng", detail: "Lấy cảm hứng từ hình tượng Cửu Long vươn mình" },
        { step: "Điêu khắc hoàn thiện", detail: "Đánh bóng thủ công tạo chiều sâu ánh sáng ngọc" },
      ],
    },
    en: {
      name: "Mekong Jade Dragon Fine Sculpture",
      categoryLabel: "Tay Do Heritage",
      origin: "Can Tho City · Mekong Delta",
      verifiedLabel: "Featured Exhibition Piece",
      summary:
        "Emerald-toned jade dragon sculpture symbolizing the nine tributaries of the Mekong Delta, showcasing rich light attenuation across every carved scale.",
      story:
        "Created as a centerpiece emblem of sustainable prosperity for the Mekong Delta at Can Tho Green Expo 2027.",
      producer: "Cuu Long Master Artisans Guild",
      moq: "Exhibition & VIP diplomatic edition",
      certification: "Official Expo Signature Piece",
      ttsScript:
        "The Mekong Jade Dragon Fine Sculpture symbolizes the nine fertile tributaries of the Cuu Long River and the region's vision for green growth.",
      traceabilitySteps: [
        { step: "Symbolic Concept", detail: "Inspired by the Nine Dragons of the Mekong Delta" },
        { step: "Master Polishing", detail: "Hand-finished for translucent emerald depth" },
      ],
    },
  },
  {
    slug: "dia-mut-nong-san-ngoc-trai",
    category: "eco",
    categoryColor: "var(--forest)",
    traceabilityCode: "CTGE-2027-K4-01",
    posterKey: "/images/prod-dia-ngoc-trai.webp",
    glbMasterKey: `${KHRONOS_CDN}/IridescentDishWithOlives/glTF-Binary/IridescentDishWithOlives.glb`,
    glbMeta: { dimensions: "24 cm × 24 cm × 6 cm", format: "Mobile & Desktop" },
    vi: {
      name: "Đĩa Trưng Bày Nông Sản Men Ngọc Trai",
      categoryLabel: "Ẩm thực & Nông sản xanh",
      origin: "Quận Bình Thủy, TP. Cần Thơ",
      verifiedLabel: "Gốm men sinh thái",
      summary:
        "Đĩa gốm phủ men ánh ngọc trai đổi sắc dưới ánh sáng tự nhiên, chuyên dùng trình bày trái cây đặc sản và mứt nông sản sạch Cần Thơ.",
      story:
        "Sự giao thoa giữa kỹ thuật tráng men ánh xà cừ truyền thống và phong cách bày trí ẩm thực xanh hiện đại.",
      producer: "Xưởng Gốm Men Sinh Thái Bình Thủy",
      moq: "50 chiếc / đơn hàng",
      certification: "An toàn thực phẩm · Men khoáng tự nhiên",
      ttsScript:
        "Đĩa Trưng Bày Nông Sản Men Ngọc Trai mang sắc men ánh xà cừ tinh tế, tôn vinh hương vị đặc sản trái cây miệt vườn Cần Thơ.",
      traceabilitySteps: [
        { step: "Men khoáng tự nhiên", detail: "Tạo hiệu ứng ánh ngọc trai mềm mại không độc hại" },
        { step: "Hoàn thiện thủ công", detail: "Kiểm định an toàn tiếp xúc thực phẩm" },
      ],
    },
    en: {
      name: "Iridescent Pearl-Glaze Harvest Dish",
      categoryLabel: "Green Gastronomy",
      origin: "Binh Thuy District, Can Tho City",
      verifiedLabel: "Eco Mineral Glaze",
      summary:
        "Lustrous pearl-glazed ceramic serving dish crafted to showcase Can Tho's organic orchard fruits and artisanal delicacies.",
      story:
        "Combining natural mineral iridescence with modern sustainable dining aesthetics for international hospitality.",
      producer: "Binh Thuy Eco Ceramics Workshop",
      moq: "50 units / order",
      certification: "Food-Safe · Natural Mineral Glaze",
      ttsScript:
        "The Iridescent Pearl-Glaze Harvest Dish highlights Mekong Delta organic fruits with a shimmering, food-safe mineral glaze.",
      traceabilitySteps: [
        { step: "Mineral Glazing", detail: "Natural iridescent sheen under ambient light" },
        { step: "Quality Inspection", detail: "Certified food-contact safe ceramic" },
      ],
    },
  },
  {
    slug: "ghe-thu-gian-noi-that-xanh",
    category: "craft",
    categoryColor: "var(--craft)",
    traceabilityCode: "CTGE-2027-K4-02",
    posterKey: "/images/prod-ghe-thu-gian.webp",
    glbMasterKey: `${KHRONOS_CDN}/SheenChair/glTF-Binary/SheenChair.glb`,
    glbMeta: { dimensions: "72 cm × 76 cm × 84 cm", format: "Mobile & Desktop" },
    vi: {
      name: "Ghế Thư Giãn Nội Thất Xanh Sinh Thái",
      categoryLabel: "Nội thất bền vững",
      origin: "TP. Cần Thơ",
      verifiedLabel: "Gỗ rừng trồng FSC",
      summary:
        "Ghế thư giãn khung gỗ rừng trồng đạt chuẩn bền vững kết hợp vải dệt sợi tự nhiên mềm mịn, thiết kế tối ưu cho không gian nghỉ dưỡng sinh thái.",
      story:
        "Từng đường cong tựa lưng công thái học kết hợp chất liệu dệt thân thiện môi trường, mang lại trải nghiệm thư thái tại các khu nghỉ dưỡng xanh ĐBSCL.",
      producer: "Liên Minh Nội Thất Xanh Tây Đô",
      moq: "10 chiếc / dự án resort",
      certification: "Gỗ FSC · Vải sợi tự nhiên",
      ttsScript:
        "Ghế Thư Giãn Nội Thất Xanh Sinh Thái kết hợp khung gỗ rừng trồng đạt chuẩn bền vững và lớp vải dệt sợi tự nhiên cao cấp.",
      traceabilitySteps: [
        { step: "Gỗ rừng trồng FSC", detail: "Nguồn gỗ hợp pháp có chứng chỉ bền vững" },
        { step: "Vải sợi tự nhiên", detail: "Mềm mại, thoáng khí phù hợp khí hậu nhiệt đới" },
      ],
    },
    en: {
      name: "Eco-Living Lounge Chair",
      categoryLabel: "Sustainable Furniture",
      origin: "Can Tho City",
      verifiedLabel: "FSC Certified Wood",
      summary:
        "Ergonomic lounge chair crafted from FSC-certified plantation timber and breathable natural-fiber fabric for eco-resort interiors.",
      story:
        "Designed for contemporary green hospitality spaces across the Mekong Delta, uniting timeless proportions with low-impact materials.",
      producer: "Tay Do Sustainable Furniture Alliance",
      moq: "10 units / resort project",
      certification: "FSC Timber · Natural Fiber Textile",
      ttsScript:
        "The Eco-Living Lounge Chair pairs FSC-certified timber with natural breathable upholstery for sustainable resort living.",
      traceabilitySteps: [
        { step: "FSC Timber", detail: "Responsibly harvested plantation hardwood" },
        { step: "Natural Upholstery", detail: "Soft, breathable textile suited for tropical climates" },
      ],
    },
  },
];

const SEED_TOURS = [
  {
    slug: "khu-1-di-san-xanh",
    number: "01",
    zoneColor: "var(--agri)",
    thumbnailKey: "/images/tour-360-1.webp",
    tourEntryKey: "https://tour.panoee.net/lang-son/634c3c6e6f1eac7d24079ed6",
    relatedProductSlugs: [
      "tuong-rong-ngoc-my-nghe-cuu-long",
      "den-bao-thuong-ho-cai-rang",
    ],
    vi: {
      title: "Khu 1 · Không Gian Di Sản & Kiến Trúc Xanh",
      tagline: "Hành trình 360° đa điểm chạm qua không gian cổng di sản, thảm cây xanh và cảnh quan thiên nhiên",
      location: "Phân khu Triển lãm 01 · Không gian 360°",
      zone: "Di sản & Cây xanh",
      description:
        "Tour 360° siêu nét tích hợp góc nhìn toàn cảnh trên cao và các điểm di chuyển trực tiếp giữa không gian kiến trúc văn hóa và cảnh quan xanh.",
      intro:
        "Khu 1 mở ra không gian thực tế ảo 360° sắc nét, cho phép khách tham quan tự do di chuyển qua từng lối đi, ngắm toàn cảnh mảng xanh cùng kiến trúc di sản truyền thống.",
      storyLead:
        "Số hóa không gian văn hóa, di sản và cảnh quan xanh bằng Tour 360° giúp du khách trong nước và quốc tế cảm nhận trọn vẹn chiều sâu triển lãm.",
      storyBlocks: [
        {
          heading: "Di chuyển đa cảnh siêu nét",
          body: "Các điểm chạm trực tiếp trên mặt đất và góc nhìn trên cao cho phép phóng to chi tiết kiến trúc và tán cây xanh mà vẫn giữ nguyên độ sắc nét.",
        },
        {
          heading: "Gắn kết tác phẩm 3D Di sản Tây Đô",
          body: "Mở ngay 2 mô hình 3D Tượng Rồng Ngọc Cửu Long và Đèn Bão Thương Hồ để xoay ngắm hoặc đặt thử ngoài thực tế.",
        },
      ],
      steps: [
        { label: "01", title: "Cổng chào Di sản Xanh", detail: "Điểm khởi đầu toàn cảnh khu di sản" },
        { label: "02", title: "Lối đi Thảm thực vật", detail: "Trải nghiệm mảng xanh kết nối kiến trúc" },
      ],
      metrics: [
        { value: "360°", label: "Toàn cảnh siêu nét" },
        { value: "2", label: "Sản phẩm 3D gắn kết" },
      ],
      ttsScript:
        "Chào mừng quý vị đến với Khu 1 — Không Gian Di Sản và Kiến Trúc Xanh tại Can Tho Green Expo 2027. Hãy xoay màn hình và chạm vào các điểm di chuyển để khám phá toàn cảnh không gian 360 độ.",
    },
    en: {
      title: "Zone 1 · Green Heritage & Architecture Pavilion",
      tagline: "Interactive multi-point 360° journey through heritage architecture and lush landscapes",
      location: "Exhibition Zone 01 · 360° Space",
      zone: "Heritage & Greenery",
      description:
        "Ultra-sharp 360° virtual tour featuring aerial overviews and seamless walkthrough points across cultural architecture and green gardens.",
      intro:
        "Zone 1 opens an immersive 360° virtual environment where international visitors can walk freely along pathways and admire heritage architecture intertwined with living greenery.",
      storyLead:
        "Digitizing cultural heritage and green architecture in ultra-sharp 360° brings Can Tho Green Expo 2027 to delegates worldwide.",
      storyBlocks: [
        {
          heading: "Multi-Resolution 360° Walkthrough",
          body: "Navigate seamlessly between ground viewpoints and aerial panoramas while zooming into intricate details without losing clarity.",
        },
        {
          heading: "Linked 3D Heritage Centerpieces",
          body: "Inspect the Mekong Jade Dragon Sculpture and Cai Rang Heritage Lantern in interactive 3D and mobile AR.",
        },
      ],
      steps: [
        { label: "01", title: "Green Heritage Gate", detail: "Panoramic arrival into the heritage zone" },
        { label: "02", title: "Botanical Walkway", detail: "Lush green corridors connecting pavilions" },
      ],
      metrics: [
        { value: "360°", label: "Ultra-sharp panorama" },
        { value: "2", label: "Linked 3D exhibits" },
      ],
      ttsScript:
        "Welcome to Zone 1, the Green Heritage and Architecture Pavilion at Can Tho Green Expo 2027. Drag to look around and tap hotspots to walk through the 360-degree space.",
    },
  },
  {
    slug: "khu-2-sinh-thai-thuc-vat",
    number: "02",
    zoneColor: "var(--orn)",
    thumbnailKey: "/images/tour-360-2.webp",
    tourEntryKey: "https://tour.panoee.net/may-waterfall/64ae1436440d4026a95cb137",
    relatedProductSlugs: [
      "chau-cay-kieng-sinh-thai-phong-dien",
      "khay-may-tre-dan-nong-san-xanh",
    ],
    vi: {
      title: "Khu 2 · Sinh Thái Dòng Chảy & Nông Nghiệp Xanh",
      tagline: "Không gian thiên nhiên sông nước kết nối nông nghiệp hữu cơ và sản phẩm thân thiện môi trường",
      location: "Phân khu Triển lãm 02 · Không gian 360°",
      zone: "Sinh thái & Nông nghiệp",
      description:
        "Khám phá cảnh quan sinh thái nước và thảm thực vật bản địa, gắn kết trực tiếp với các sản phẩm nông nghiệp xanh Phong Điền.",
      intro:
        "Khu 2 tôn vinh hệ sinh thái nước trong lành và mô hình canh tác xanh bền vững của vùng Đồng bằng sông Cửu Long.",
      storyLead:
        "Nông nghiệp xanh và bảo tồn nguồn nước là trụ cột phát triển bền vững của Cần Thơ.",
      storyBlocks: [
        {
          heading: "Cảnh quan thiên nhiên đa tầng",
          body: "Trải nghiệm góc nhìn 360° sống động giữa dòng chảy tự nhiên và thảm cây xanh nhiệt đới.",
        },
      ],
      steps: [
        { label: "01", title: "Không gian dòng chảy", detail: "Điểm ngắm cảnh quan sinh thái trung tâm" },
      ],
      metrics: [
        { value: "360°", label: "Đa điểm chạm" },
        { value: "2", label: "Sản phẩm 3D gắn kết" },
      ],
      ttsScript:
        "Chào mừng quý vị đến với Khu 2 — Sinh Thái Dòng Chảy và Nông Nghiệp Xanh, nơi giới thiệu các giải pháp canh tác hữu cơ và bao bì xanh không nhựa.",
    },
    en: {
      title: "Zone 2 · Water Ecology & Green Agriculture",
      tagline: "Natural waterways connecting organic farming and plastic-free Mekong crafts",
      location: "Exhibition Zone 02 · 360° Space",
      zone: "Ecology & Agriculture",
      description:
        "Explore water ecosystems and lush tropical flora connected directly to Phong Dien green agriculture exhibits.",
      intro:
        "Zone 2 celebrates clean water ecosystems and sustainable agricultural innovation across the Mekong Delta.",
      storyLead:
        "Green agriculture and water stewardship form the foundation of Can Tho's sustainable future.",
      storyBlocks: [
        {
          heading: "Multi-Layered Natural Scenery",
          body: "Experience vivid 360° views of flowing waters and native tropical greenery.",
        },
      ],
      steps: [
        { label: "01", title: "Waterfront Overlook", detail: "Central ecological panorama viewpoint" },
      ],
      metrics: [
        { value: "360°", label: "Interactive tour" },
        { value: "2", label: "Linked 3D exhibits" },
      ],
      ttsScript:
        "Welcome to Zone 2, Water Ecology and Green Agriculture, showcasing organic cultivation and plastic-free Mekong crafts.",
    },
  },
  {
    slug: "khu-3-du-lich-sinh-thai-mo",
    number: "03",
    zoneColor: "var(--forest)",
    thumbnailKey: "/images/tour-360-3.webp",
    tourEntryKey: "https://tour.panoee.net/destar/99",
    relatedProductSlugs: [
      "lo-hoa-nghe-thuat-lang-hoa-mien-tay",
      "dia-mut-nong-san-ngoc-trai",
    ],
    vi: {
      title: "Khu 3 · Du Lịch Sinh Thái & Không Gian Mở",
      tagline: "Trải nghiệm không gian nghỉ dưỡng xanh, nghệ thuật hoa kiểng và ẩm thực đặc sản",
      location: "Phân khu Triển lãm 03 · Không gian 360°",
      zone: "Du lịch sinh thái",
      description:
        "Không gian mở giao hòa thiên nhiên, giới thiệu tiềm năng du lịch sinh thái và nghệ thuật trưng bày làng hoa miền Tây.",
      intro:
        "Khu 3 mang đến góc nhìn toàn cảnh về mô hình du lịch sinh thái chất lượng cao kết hợp trải nghiệm văn hóa bản địa.",
      storyLead:
        "Du lịch sinh thái xanh là cầu nối quảng bá hình ảnh Cần Thơ thân thiện đến bạn bè quốc tế.",
      storyBlocks: [
        {
          heading: "Không gian đón tiếp quốc tế",
          body: "Thiết kế mở gần gũi thiên nhiên, tôn vinh nghệ thuật hoa và ẩm thực miệt vườn.",
        },
      ],
      steps: [
        { label: "01", title: "Quảng trường mở", detail: "Góc nhìn 360° khu đón tiếp sinh thái" },
      ],
      metrics: [
        { value: "360°", label: "Không gian mở" },
        { value: "2", label: "Sản phẩm 3D gắn kết" },
      ],
      ttsScript:
        "Chào mừng quý vị đến với Khu 3 — Du Lịch Sinh Thái và Không Gian Mở tại Can Tho Green Expo 2027.",
    },
    en: {
      title: "Zone 3 · Eco-Tourism & Open Pavilion",
      tagline: "Open-air green hospitality, floral artistry, and Mekong gastronomy",
      location: "Exhibition Zone 03 · 360° Space",
      zone: "Eco-Tourism",
      description:
        "An open-air eco-tourism pavilion showcasing Can Tho's sustainable hospitality, flower villages, and culinary heritage.",
      intro:
        "Zone 3 presents high-quality eco-tourism experiences blending serene landscapes with authentic Mekong hospitality.",
      storyLead:
        "Sustainable eco-tourism introduces Can Tho's warmth and natural beauty to international guests.",
      storyBlocks: [
        {
          heading: "International Welcome Space",
          body: "Open architectural design celebrating regional floriculture and organic gastronomy.",
        },
      ],
      steps: [
        { label: "01", title: "Open Pavilion Plaza", detail: "360° view of the eco-tourism showcase" },
      ],
      metrics: [
        { value: "360°", label: "Open-air tour" },
        { value: "2", label: "Linked 3D exhibits" },
      ],
      ttsScript:
        "Welcome to Zone 3, the Eco-Tourism and Open Pavilion at Can Tho Green Expo 2027.",
    },
  },
  {
    slug: "khu-4-vuon-nhiet-doi-tra-dao",
    number: "04",
    zoneColor: "var(--craft)",
    thumbnailKey: "/images/tour-360-4.webp",
    tourEntryKey: "https://tour.panoee.net/ethanvillatour/garden-3",
    relatedProductSlugs: [
      "tach-tra-su-miet-vuon-tay-do",
      "ghe-thu-gian-noi-that-xanh",
    ],
    vi: {
      title: "Khu 4 · Vườn Nhiệt Đới & Không Gian Trà Đạo",
      tagline: "Khu vườn xanh yên tĩnh kết nối nghệ thuật trà đạo, gốm sứ và nội thất bền vững",
      location: "Phân khu Triển lãm 04 · Không gian 360°",
      zone: "Vườn xanh & Trà đạo",
      description:
        "Dạo bước trong khu vườn nhiệt đới thanh bình, khám phá không gian thưởng trà ngoại giao và nội thất gỗ bền vững.",
      intro:
        "Khu 4 là điểm dừng chân tinh tế dành cho khách tham quan và đại biểu quốc tế thưởng lãm nghệ thuật sống xanh.",
      storyLead:
        "Sự giao hòa giữa khu vườn nhiệt đới, trà đạo và nội thất bền vững tạo nên dấu ấn đối ngoại đặc sắc.",
      storyBlocks: [
        {
          heading: "Không gian thưởng trà & thư giãn",
          body: "Trải nghiệm 360° sắc nét giữa vườn cây nhiệt đới cùng tách trà sứ thấu quang và ghế thư giãn gỗ FSC.",
        },
      ],
      steps: [
        { label: "01", title: "Vườn nhiệt đới trung tâm", detail: "Toàn cảnh không gian xanh thư giãn" },
      ],
      metrics: [
        { value: "360°", label: "Vườn nhiệt đới" },
        { value: "2", label: "Sản phẩm 3D gắn kết" },
      ],
      ttsScript:
        "Chào mừng quý vị đến với Khu 4 — Vườn Nhiệt Đới và Không Gian Trà Đạo, nơi tôn vinh phong cách sống xanh và nghệ thuật tiếp khách tinh tế.",
    },
    en: {
      title: "Zone 4 · Tropical Garden & Tea Lounge",
      tagline: "Serene tropical garden uniting diplomatic tea culture, fine ceramics, and sustainable furniture",
      location: "Exhibition Zone 04 · 360° Space",
      zone: "Garden & Tea Culture",
      description:
        "Stroll through a tranquil tropical garden showcasing fine porcelain tea ware and FSC-certified eco furniture.",
      intro:
        "Zone 4 offers a refined sanctuary for international delegates to experience green living and Mekong tea hospitality.",
      storyLead:
        "Harmonizing tropical greenery, tea culture, and sustainable design for memorable diplomatic encounters.",
      storyBlocks: [
        {
          heading: "Tea & Sustainable Living Sanctuary",
          body: "Explore the 360° tropical garden alongside translucent porcelain teacups and FSC timber lounge seating.",
        },
      ],
      steps: [
        { label: "01", title: "Central Tropical Garden", detail: "360° view of the green lounge" },
      ],
      metrics: [
        { value: "360°", label: "Tropical garden" },
        { value: "2", label: "Linked 3D exhibits" },
      ],
      ttsScript:
        "Welcome to Zone 4, the Tropical Garden and Tea Lounge, celebrating sustainable living and refined diplomatic hospitality.",
    },
  },
];

async function main() {
  console.log("Seeding CANTHO GREEN EXPO 2027 (RBAC 2-tier + Bilingual VI/EN)...");

  // 1. Seed SUPER_ADMIN
  const superEmail = (
    process.env.SUPER_ADMIN_EMAIL || "superadmin@canthogreenexpo.com"
  )
    .trim()
    .toLowerCase();
  const superPassword = process.env.SUPER_ADMIN_PASSWORD?.trim();
  if (!superPassword && process.env.NODE_ENV === "production") {
    throw new Error("SUPER_ADMIN_PASSWORD is required in production seed.");
  }
  const superHash = await bcrypt.hash(
    superPassword || "SuperAdminExpo2027!ChangeMe",
    12
  );

  await prisma.adminUser.upsert({
    where: { email: superEmail },
    update: { role: "SUPER_ADMIN", isActive: true },
    create: {
      email: superEmail,
      fullName: "Super Administrator",
      passwordHash: superHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });
  console.log(`- SUPER_ADMIN ready: ${superEmail}`);

  // 2. Seed optional Client ADMIN
  const clientEmail = process.env.CLIENT_ADMIN_EMAIL?.trim().toLowerCase();
  const clientPassword = process.env.CLIENT_ADMIN_PASSWORD?.trim();
  if (clientEmail && clientPassword) {
    const clientHash = await bcrypt.hash(clientPassword, 12);
    await prisma.adminUser.upsert({
      where: { email: clientEmail },
      update: { role: "ADMIN", isActive: true },
      create: {
        email: clientEmail,
        fullName: "Client Administrator",
        passwordHash: clientHash,
        role: "ADMIN",
        isActive: true,
      },
    });
    console.log(`- Client ADMIN ready: ${clientEmail}`);
  }

  // 3. Seed 8 Bilingual Products
  const productIdBySlug = new Map<string, string>();
  for (let i = 0; i < SEED_PRODUCTS.length; i++) {
    const p = SEED_PRODUCTS[i];
    const row = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        category: p.category,
        categoryColor: p.categoryColor,
        verified: true,
        traceabilityCode: p.traceabilityCode,
        posterKey: p.posterKey,
        glbMasterKey: p.glbMasterKey,
        glbMeta: p.glbMeta as Prisma.InputJsonValue,
        status: "PUBLISHED",
        sortOrder: i,
      },
      create: {
        slug: p.slug,
        category: p.category,
        categoryColor: p.categoryColor,
        verified: true,
        traceabilityCode: p.traceabilityCode,
        posterKey: p.posterKey,
        glbMasterKey: p.glbMasterKey,
        glbMeta: p.glbMeta as Prisma.InputJsonValue,
        status: "PUBLISHED",
        sortOrder: i,
      },
    });
    productIdBySlug.set(p.slug, row.id);

    for (const locale of ["vi", "en"] as const) {
      const t = p[locale];
      await prisma.productTranslation.upsert({
        where: { productId_locale: { productId: row.id, locale } },
        update: {
          name: t.name,
          categoryLabel: t.categoryLabel,
          origin: t.origin,
          verifiedLabel: t.verifiedLabel,
          summary: t.summary,
          story: t.story,
          producer: t.producer,
          moq: t.moq,
          certification: t.certification,
          traceabilitySteps: t.traceabilitySteps as unknown as Prisma.InputJsonValue,
          ttsScript: t.ttsScript,
        },
        create: {
          productId: row.id,
          locale,
          name: t.name,
          categoryLabel: t.categoryLabel,
          origin: t.origin,
          verifiedLabel: t.verifiedLabel,
          summary: t.summary,
          story: t.story,
          producer: t.producer,
          moq: t.moq,
          certification: t.certification,
          traceabilitySteps: t.traceabilitySteps as unknown as Prisma.InputJsonValue,
          ttsScript: t.ttsScript,
        },
      });
    }
  }
  console.log(`- Seeded ${SEED_PRODUCTS.length} bilingual (vi/en) 3D products.`);

  // 4. Seed 4 Bilingual 360° Tour Scenes
  for (let i = 0; i < SEED_TOURS.length; i++) {
    const s = SEED_TOURS[i];
    const sceneRow = await prisma.tourScene.upsert({
      where: { slug: s.slug },
      update: {
        number: s.number,
        zoneColor: s.zoneColor,
        thumbnailKey: s.thumbnailKey,
        tourSourceType: "EXTERNAL_URL",
        tourEntryKey: s.tourEntryKey,
        status: "PUBLISHED",
        sortOrder: i,
      },
      create: {
        slug: s.slug,
        number: s.number,
        zoneColor: s.zoneColor,
        thumbnailKey: s.thumbnailKey,
        tourSourceType: "EXTERNAL_URL",
        tourEntryKey: s.tourEntryKey,
        status: "PUBLISHED",
        sortOrder: i,
      },
    });

    for (const locale of ["vi", "en"] as const) {
      const t = s[locale];
      await prisma.tourSceneTranslation.upsert({
        where: { tourSceneId_locale: { tourSceneId: sceneRow.id, locale } },
        update: {
          title: t.title,
          tagline: t.tagline,
          location: t.location,
          zone: t.zone,
          description: t.description,
          intro: t.intro,
          storyLead: t.storyLead,
          storyBlocks: t.storyBlocks as unknown as Prisma.InputJsonValue,
          steps: t.steps as unknown as Prisma.InputJsonValue,
          metrics: t.metrics as unknown as Prisma.InputJsonValue,
          ttsScript: t.ttsScript,
        },
        create: {
          tourSceneId: sceneRow.id,
          locale,
          title: t.title,
          tagline: t.tagline,
          location: t.location,
          zone: t.zone,
          description: t.description,
          intro: t.intro,
          storyLead: t.storyLead,
          storyBlocks: t.storyBlocks as unknown as Prisma.InputJsonValue,
          steps: t.steps as unknown as Prisma.InputJsonValue,
          metrics: t.metrics as unknown as Prisma.InputJsonValue,
          ttsScript: t.ttsScript,
        },
      });
    }

    await prisma.tourSceneProduct.deleteMany({
      where: { tourSceneId: sceneRow.id },
    });
    for (let j = 0; j < s.relatedProductSlugs.length; j++) {
      const prodId = productIdBySlug.get(s.relatedProductSlugs[j]);
      if (!prodId) continue;
      await prisma.tourSceneProduct.create({
        data: { tourSceneId: sceneRow.id, productId: prodId, sortOrder: j },
      });
    }
  }
  console.log(`- Seeded ${SEED_TOURS.length} bilingual (vi/en) 360° zones.`);
  console.log("Seed completed!");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
