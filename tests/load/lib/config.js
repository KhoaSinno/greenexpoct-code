export const BASE_URL = (__ENV.BASE_URL || "https://canthogreenexpo.com").replace(/\/+$/, "");

export const PRODUCT_SLUGS = [
  "chau-cay-kieng-sinh-thai-phong-dien",
  "khay-may-tre-dan-nong-san-xanh",
  "lo-hoa-nghe-thuat-lang-hoa-mien-tay",
  "den-bao-thuong-ho-cai-rang",
  "tach-tra-su-miet-vuon-tay-do",
  "tuong-rong-ngoc-my-nghe-cuu-long",
  "dia-mut-nong-san-ngoc-trai",
  "ghe-thu-gian-noi-that-xanh",
];

export const TOUR_IDS = [
  "khu-1-di-san-xanh",
  "khu-2-sinh-thai-thuc-vat",
  "khu-3-du-lich-sinh-thai-mo",
  "khu-4-vuon-nhiet-doi-tra-dao",
];

export const NEWS_CATEGORY_SLUGS = [
  "chinh-sach-nong-nghiep",
  "doi-moi-sang-tao",
  "san-pham-doanh-nghiep",
  "du-lich-dia-phuong",
  "su-kien-trien-lam",
  "dich-vu-doi-tac",
];

export const NEWS_ARTICLE_SLUGS = [
  "can-tho-mo-rong-76000-ha-lua-chat-luong-cao-phat-thai-thap",
  "chuyen-doi-kep-kinh-te-tuan-hoan-nong-nghiep-cong-nghe-xanh-can-tho",
  "nong-san-ocop-4-5-sao-can-tho-chinh-phuc-thi-truong-xuat-khau",
  "du-lich-sinh-thai-cho-noi-cai-rang-miet-vuon-phong-dien-can-tho",
  "can-tho-day-manh-trien-lam-nong-nghiep-xanh-ket-noi-giao-thuong-quoc-te",
  "cang-cai-cui-va-chuoi-cung-ung-lanh-giai-bai-toan-logistics-xanh-dbscl",
];

export function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function pickLocale(enRatio = 0.3) {
  return Math.random() < enRatio ? "en" : "vi";
}

export function buildHeaders(locale, extra = {}) {
  return {
    "User-Agent": "CanThoGreenExpo-k6-LoadTest/1.0",
    "Accept-Language": locale === "en" ? "en-US,en;q=0.9" : "vi-VN,vi;q=0.9",
    Cookie: `ctge_locale=${locale}`,
    ...extra,
  };
}
