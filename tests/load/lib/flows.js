import http from "k6/http";
import { check, sleep } from "k6";
import { Trend } from "k6/metrics";
import {
  BASE_URL,
  PRODUCT_SLUGS,
  TOUR_IDS,
  NEWS_CATEGORY_SLUGS,
  NEWS_ARTICLE_SLUGS,
  pickRandom,
  pickLocale,
  buildHeaders,
} from "./config.js";

export const homepageDuration = new Trend("route_homepage_ms", true);
export const productDuration = new Trend("route_product_ms", true);
export const tourDuration = new Trend("route_tour_ms", true);
export const newsDuration = new Trend("route_news_ms", true);
export const healthDuration = new Trend("route_health_ms", true);

function verifyHtmlResponse(res, label) {
  return check(res, {
    [`${label}: status 200`]: (r) => r.status === 200,
    [`${label}: valid HTML`]: (r) =>
      typeof r.body === "string" &&
      r.body.length > 1000 &&
      r.body.includes("CANTHO GREEN EXPO"),
  });
}

export function visitHomepage() {
  const locale = pickLocale(0.3);
  const res = http.get(`${BASE_URL}/`, {
    headers: buildHeaders(locale),
    tags: { route: "homepage", locale },
  });
  homepageDuration.add(res.timings.duration);
  verifyHtmlResponse(res, "homepage");
}

export function scanQrProduct() {
  const locale = pickLocale(0.35);
  const slug = pickRandom(PRODUCT_SLUGS);
  const res = http.get(`${BASE_URL}/san-pham/${slug}`, {
    headers: buildHeaders(locale),
    tags: { route: "product", locale },
  });
  productDuration.add(res.timings.duration);
  verifyHtmlResponse(res, "product");
}

export function openTour360() {
  const locale = pickLocale(0.3);
  const id = pickRandom(TOUR_IDS);
  const res = http.get(`${BASE_URL}/trai-nghiem-360/${id}`, {
    headers: buildHeaders(locale),
    tags: { route: "tour360", locale },
  });
  tourDuration.add(res.timings.duration);
  verifyHtmlResponse(res, "tour360");
}

export function browseNewsroom() {
  const locale = pickLocale(0.25);
  const roll = Math.random();
  let url = `${BASE_URL}/tin-tuc`;
  let label = "news-portal";

  if (roll < 0.45) {
    url = `${BASE_URL}/tin-tuc`;
  } else if (roll < 0.7) {
    url = `${BASE_URL}/tin-tuc/chuyen-muc/${pickRandom(NEWS_CATEGORY_SLUGS)}`;
    label = "news-category";
  } else {
    url = `${BASE_URL}/tin-tuc/${pickRandom(NEWS_ARTICLE_SLUGS)}`;
    label = "news-article";
  }

  const res = http.get(url, {
    headers: buildHeaders(locale),
    tags: { route: label, locale },
  });
  newsDuration.add(res.timings.duration);
  verifyHtmlResponse(res, label);
}

export function checkHealthAndFeeds() {
  const roll = Math.random();
  const url =
    roll < 0.6
      ? `${BASE_URL}/api/health`
      : roll < 0.85
        ? `${BASE_URL}/sitemap.xml`
        : `${BASE_URL}/news-sitemap.xml`;

  const res = http.get(url, {
    headers: { "User-Agent": "CanThoGreenExpo-k6-LoadTest/1.0" },
    tags: { route: "health-feed" },
  });
  healthDuration.add(res.timings.duration);
  check(res, {
    "health/feed: status 200": (r) => r.status === 200,
  });
}

/**
 * Weighted exhibition visitor journey:
 * 35% Homepage | 30% QR -> 3D Product | 15% Tour 360 | 15% Newsroom | 5% Health/Feeds
 */
export function runWeightedVisitorFlow(thinkMin = 1, thinkMax = 2.5) {
  const r = Math.random();
  if (r < 0.35) {
    visitHomepage();
  } else if (r < 0.65) {
    scanQrProduct();
  } else if (r < 0.8) {
    openTour360();
  } else if (r < 0.95) {
    browseNewsroom();
  } else {
    checkHealthAndFeeds();
  }

  const pause = thinkMin + Math.random() * (thinkMax - thinkMin);
  sleep(pause);
}
