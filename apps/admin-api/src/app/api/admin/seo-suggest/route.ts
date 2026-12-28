import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkDistributedRateLimit } from "@greenexpo/db/redis";
import { requirePermission } from "@/lib/auth";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const SeoSuggestSchema = z.object({
  locale: z.enum(["vi", "en"]).default("vi"),
  title: z.string().trim().min(3).max(240),
  excerpt: z.string().trim().max(1000).default(""),
  content: z.string().trim().max(60000).default(""),
  categoryName: z.string().trim().max(120).default(""),
});

const SEO_SYSTEM_PROMPT = `You are a senior Technical SEO & Editorial strategist for CANTHO GREEN EXPO 2027 (official digital exhibition & newsroom of Can Tho City, Vietnam).
Given an article's title, excerpt, category, and body text, generate high-CTR, faithful SEO metadata in the SAME language as the input locale ("vi" or "en").
Strict rules:
1. seoTitle: 45-62 characters, front-load the primary topic keyword naturally, clear and authoritative (NO clickbait, NO keyword stuffing, NO site name suffix).
2. seoDescription: 125-158 characters, summarizes the concrete value/facts of the article so readers click on Google Search & Discover.
3. tags: 5 to 7 concise, relevant topical tags (2-4 words each, no "#" prefix).
4. STRICT FAITHFULNESS: Base every word strictly on the provided article. Never invent facts.
5. Return ONLY valid JSON with exact keys: { "seoTitle": string, "seoDescription": string, "tags": string[] }.`;

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "news:write");
  if (!auth.ok) return auth.response;

  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API ||
    ""
  ).trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ admin-api." },
      { status: 503 }
    );
  }

  const rl = await checkDistributedRateLimit({
    bucket: "admin-seo-suggest",
    identifier: auth.session.sub,
    maxRequests: 20,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Đã vượt giới hạn gợi ý SEO AI (20 lượt/phút). Thử lại sau ${rl.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  const parsed = SeoSuggestSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Vui lòng nhập tiêu đề bài viết trước khi dùng gợi ý SEO AI." },
      { status: 400 }
    );
  }

  const plainContent = parsed.data.content
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 3000);

  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(15_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: SEO_SYSTEM_PROMPT }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: JSON.stringify({
                    locale: parsed.data.locale,
                    categoryName: parsed.data.categoryName,
                    title: parsed.data.title,
                    excerpt: parsed.data.excerpt,
                    contentPreview: plainContent,
                  }),
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      }
    );

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        data?.error?.message || `Gemini API returned HTTP ${res.status}`;
      return NextResponse.json(
        { error: `Không thể tạo gợi ý SEO lúc này: ${msg}` },
        { status: 502 }
      );
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsedOut = JSON.parse(rawText) as {
      seoTitle?: string;
      seoDescription?: string;
      tags?: string[];
    };

    return NextResponse.json({
      ok: true,
      suggestion: {
        seoTitle: String(parsedOut.seoTitle || "").trim().slice(0, 120),
        seoDescription: String(parsedOut.seoDescription || "")
          .trim()
          .slice(0, 320),
        tags: Array.isArray(parsedOut.tags)
          ? parsedOut.tags
              .map((t) => String(t).replace(/^#/, "").trim())
              .filter(Boolean)
              .slice(0, 10)
          : [],
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Quá thời gian kết nối Gemini API. Vui lòng thử lại." },
      { status: 504 }
    );
  }
}
