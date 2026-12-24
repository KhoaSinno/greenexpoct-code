import type { Locale } from "@greenexpo/contracts/locale";

export const UI_COPY = {
  vi: {
    brandSub: "TRIỂN LÃM SỐ 3D · AR · 360°",
    nav: {
      home: "Khám phá",
      tour360: "Tour 360° Cần Thơ",
      products: "Sản phẩm 3D & AR",
      cta3d: "Trải nghiệm 3D/AR",
    },
    hero: {
      pill: "KHÔNG GIAN TRIỂN LÃM SỐ 3D · AR · TOUR 360° CẦN THƠ",
      eyebrow:
        "CANTHO GREEN EXPO 2027 · Thành phố Cần Thơ · Triển lãm Số 3D / AR / 360°",
      title: "CANTHO GREEN EXPO 2027",
      subtitle:
        "Không gian triển lãm số Tây Đô — Khám phá 4 khu vực sinh thái xanh qua Tour 360° đa điểm tương tác siêu nét và trải nghiệm 8 sản phẩm trưng bày 3D, AR gắn kết trực tiếp với từng phân khu.",
      ctaProducts: "Khám phá Sản phẩm 3D & AR",
      ctaTour: "Trải nghiệm Tour 360° Cần Thơ",
      qrLabel: "Mở trên điện thoại",
    },
    stats: {
      eyebrow: "Cần Thơ Xanh Bằng Số",
      title: "Nền tảng trưng bày số",
      items: [
        {
          id: "models",
          value: "3D · AR",
          label: "Tương thích mọi thiết bị",
          sub: "Điện thoại Android · iPhone · Máy tính",
          kind: "ring" as const,
          percent: 96,
        },
        {
          id: "tour360",
          value: "4 Khu 360°",
          label: "Không gian tham quan 4K",
          sub: "Di chuyển trực quan qua nhiều điểm cảnh",
          kind: "bar" as const,
          percent: 95,
        },
        {
          id: "tts",
          value: "Thuyết minh",
          label: "Giọng đọc Song ngữ VI · EN",
          sub: "Hỗ trợ khách trong nước & quốc tế",
          kind: "bars" as const,
          bars: [42, 68, 95, 76, 88],
        },
        {
          id: "ocop",
          value: "8 Sản phẩm",
          label: "Gắn kết 4 phân khu 360°",
          sub: "Xoay ngắm 3D & đặt thử ngoài thực tế",
          kind: "ring" as const,
          percent: 100,
        },
      ],
    },
    tour: {
      eyebrow: "KHÔNG GIAN THỰC TẾ ẢO 360°",
      heading: "Trải nghiệm Cần Thơ qua Tour 360°",
      desc: "Khám phá trực quan không gian sông nước và khu triển lãm Tây Đô ở góc nhìn toàn cảnh 360° tương tác mượt mà. Bấm vào từng thẻ điểm chạm bên dưới để mở trang trải nghiệm 360° chi tiết kèm thuyết minh.",
      reload: "Tải lại góc nhìn",
      fullscreen: "Toàn màn hình",
    },
    products: {
      eyebrow: "KHU TRƯNG BÀY 3D · AR · THUYẾT MINH",
      heading: "Sản phẩm trưng bày 3D Cần Thơ",
      desc: "Chọn bất kỳ sản phẩm nào để xem chi tiết thông tin, xoay mô hình 3D siêu nét và đặt thực tế tăng cường (AR) trên điện thoại.",
      showing: (shown: number, total: number) =>
        `Hiển thị ${shown} / ${total} sản phẩm 3D`,
      searchPlaceholder: "Tìm sản phẩm, xuất xứ, khu trưng bày...",
    },
  },
  en: {
    brandSub: "3D · AR · 360° DIGITAL EXHIBITION",
    nav: {
      home: "Explore",
      tour360: "Can Tho 360° Tours",
      products: "3D & AR Exhibits",
      cta3d: "3D/AR Showcase",
    },
    hero: {
      pill: "3D · AR · 360° INTERACTIVE DIGITAL PAVILION · CAN THO",
      eyebrow:
        "CANTHO GREEN EXPO 2027 · Can Tho City, Vietnam · Digital Exhibition",
      title: "CANTHO GREEN EXPO 2027",
      subtitle:
        "Discover the Mekong Delta's sustainable digital exhibition — walk through 4 ultra-sharp 360° eco-zones and inspect 8 signature 3D & AR exhibits linked directly to each pavilion.",
      ctaProducts: "Explore 3D & AR Exhibits",
      ctaTour: "Experience 360° Virtual Tours",
      qrLabel: "Scan on mobile",
    },
    stats: {
      eyebrow: "Can Tho Green in Numbers",
      title: "Digital Exhibition Platform",
      items: [
        {
          id: "models",
          value: "3D · AR",
          label: "Cross-Device Ready",
          sub: "Android · iPhone · iPad · Desktop",
          kind: "ring" as const,
          percent: 96,
        },
        {
          id: "tour360",
          value: "4 Zones 360°",
          label: "Ultra-Sharp 4K Spaces",
          sub: "Seamless multi-point walkthroughs",
          kind: "bar" as const,
          percent: 95,
        },
        {
          id: "tts",
          value: "Audio Guide",
          label: "Bilingual VI · EN Narration",
          sub: "Tailored for international delegates",
          kind: "bars" as const,
          bars: [42, 68, 95, 76, 88],
        },
        {
          id: "ocop",
          value: "8 Exhibits",
          label: "Linked to 4 Eco-Zones",
          sub: "Interactive 3D & real-space AR",
          kind: "ring" as const,
          percent: 100,
        },
      ],
    },
    tour: {
      eyebrow: "INTERACTIVE 360° VIRTUAL SPACES",
      heading: "Experience Can Tho in 360°",
      desc: "Walk through Can Tho's riverine landscapes and green pavilions in ultra-sharp 360° panorama. Select any zone card below to open the full interactive tour with audio narration.",
      reload: "Reload view",
      fullscreen: "Fullscreen",
    },
    products: {
      eyebrow: "3D · AR SHOWCASE & AUDIO GUIDE",
      heading: "Can Tho 3D Exhibition Products",
      desc: "Select any exhibit to inspect details, rotate high-fidelity 3D models, and preview them in real-world Augmented Reality (AR) on mobile.",
      showing: (shown: number, total: number) =>
        `Showing ${shown} / ${total} 3D exhibits`,
      searchPlaceholder: "Search exhibits, origin, pavilion...",
    },
  },
} as const;

export function getUiCopy(locale: Locale) {
  return UI_COPY[locale] ?? UI_COPY.vi;
}
