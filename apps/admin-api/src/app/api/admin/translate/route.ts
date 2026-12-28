import { NextRequest, NextResponse } from "next/server";
import { TranslateContentSchema } from "@greenexpo/contracts/schemas";
import { checkDistributedRateLimit } from "@greenexpo/db/redis";
import { requirePermission } from "@/lib/auth";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const DIPLOMATIC_SYSTEM_PROMPT = `You are a strictly faithful Vietnamese-to-English translator for CANTHO GREEN EXPO 2027.
Translate ONLY the exact meaning of each field in the provided Vietnamese JSON object into clear, natural English.
Strict rules (NEVER violate):
1. STRICT FAITHFULNESS (NO HALLUCINATION): Translate every sentence accurately according to its actual Vietnamese meaning. NEVER invent new facts, NEVER replace the user's text with generic Can Tho / exhibition marketing copy, and NEVER change the topic even if the input looks like test text or unrelated content.
2. PRESERVE EMPTY FIELDS: If a field in the input JSON is "" (empty string) or [] (empty array), you MUST return "" or [] unchanged. NEVER fabricate producer names, certifications, or traceability steps.
3. PRESERVE HTML TAGS & MEDIA TOKENS: If a string contains HTML markup (<p>, <strong>, <em>, <ul>, <ol>, <li>, <h2>, <h3>, <blockquote>, <a href="...">, <figure>, <figcaption>) or placeholder tokens like [[MEDIA_0]], [[MEDIA_1]], you MUST keep every HTML tag, href URL, and [[MEDIA_N]] token verbatim in its exact position while translating ONLY the human-readable Vietnamese text (including anchor text and <figcaption>).
4. PROPER NOUNS: Keep Vietnamese proper nouns clean without diacritics when appropriate (Can Tho, Cai Rang, Phong Dien, Binh Thuy, Ninh Kieu, Tay Do, Hau River, VietGAP, OCOP, FSC).
5. FORMAT: Keep the exact same JSON keys and array lengths as the input. Return ONLY valid JSON (no markdown fences, no commentary).`;

const MEDIA_TAG_PATTERN =
  /<img\b[^>]*\/?>|<video\b[^>]*>[\s\S]*?<\/video>|<div\b[^>]*data-video-embed="true"[^>]*>[\s\S]*?<\/div>/gi;

function protectMediaHtml(html: string): {
  masked: string;
  tokens: string[];
} {
  const tokens: string[] = [];
  const masked = html.replace(MEDIA_TAG_PATTERN, (match) => {
    const idx = tokens.length;
    tokens.push(match);
    return `[[MEDIA_${idx}]]`;
  });
  return { masked, tokens };
}

function restoreMediaHtml(html: string, tokens: string[]): string {
  let restored = html;
  const missing: string[] = [];
  tokens.forEach((original, idx) => {
    const token = `[[MEDIA_${idx}]]`;
    if (restored.includes(token)) {
      restored = restored.replaceAll(token, original);
    } else {
      missing.push(original);
    }
  });
  if (missing.length > 0) {
    restored = `${restored}\n${missing.join("\n")}`;
  }
  return restored;
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "products:write");
  if (!auth.ok) return auth.response;

  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API ||
    ""
  ).trim();

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Chưa cấu hình GEMINI_API_KEY trên máy chủ admin-api. Vui lòng thêm biến môi trường GEMINI_API_KEY.",
      },
      { status: 503 }
    );
  }

  const rl = await checkDistributedRateLimit({
    bucket: "admin-translate",
    identifier: auth.session.sub,
    maxRequests: 20,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Đã vượt giới hạn dịch tự động (20 lượt/phút). Thử lại sau ${rl.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  const parsed = TranslateContentSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu cần dịch không hợp lệ.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const model = (
    process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL
  ).trim();

  // Protect inline images, R2 videos, and YouTube/Vimeo embeds from AI alteration
  const payloadForGemini: Record<string, unknown> = { ...parsed.data.payload };
  const protectedFields: Record<string, string[]> = {};
  for (const field of ["story", "intro", "content"] as const) {
    const raw = payloadForGemini[field];
    if (typeof raw === "string" && raw.length > 0) {
      const { masked, tokens } = protectMediaHtml(raw);
      if (tokens.length > 0) {
        payloadForGemini[field] = masked;
        protectedFields[field] = tokens;
      }
    }
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(15_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: DIPLOMATIC_SYSTEM_PROMPT }] },
          contents: [
            {
              role: "user",
              parts: [{ text: JSON.stringify(payloadForGemini) }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0,
          },
        }),
      }
    );

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        data?.error?.message || `Gemini API returned HTTP ${res.status}`;
      console.error("[Admin Translate Error]:", msg);
      return NextResponse.json(
        { error: `Không thể dịch tự động lúc này: ${msg}` },
        { status: 502 }
      );
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const translated = JSON.parse(rawText) as Record<string, unknown>;

    for (const [field, tokens] of Object.entries(protectedFields)) {
      if (typeof translated[field] === "string") {
        translated[field] = restoreMediaHtml(
          translated[field] as string,
          tokens
        );
      }
    }

    return NextResponse.json({
      ok: true,
      model,
      translated,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gemini translation request failed.";
    console.error("[Admin Translate Exception]:", msg);
    return NextResponse.json(
      { error: "Quá thời gian hoặc lỗi kết nối Gemini API. Vui lòng thử lại." },
      { status: 504 }
    );
  }
}
