import { NextRequest, NextResponse } from "next/server";
import { TranslateContentSchema } from "@greenexpo/contracts/schemas";
import { checkDistributedRateLimit } from "@greenexpo/db/redis";
import { requirePermission } from "@/lib/auth";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const DIPLOMATIC_SYSTEM_PROMPT = `You are an official diplomatic translator for CANTHO GREEN EXPO 2027 (Can Tho City, Mekong Delta, Vietnam).
Translate the Vietnamese JSON object into refined, natural, leadership-friendly English suitable for international delegates and diplomatic guests.
Rules:
1. Preserve proper nouns cleanly without diacritics: Can Tho, Cai Rang Floating Market, Phong Dien, Binh Thuy, Ninh Kieu, Tay Do, Hau River, Cuu Long, Mekong Delta, VietGAP, OCOP, FSC.
2. NEVER insert technical 3D/web jargon (GLB, USDZ, PBR, KTX2, Meshopt, TTS, CMS, API, polygon, triangles).
3. Keep the EXACT same JSON keys and array structure as the input.
4. Translate ttsScript into natural, warm spoken English audio narration.
5. Return ONLY valid JSON (no markdown fences, no commentary).`;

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
              parts: [{ text: JSON.stringify(parsed.data.payload) }],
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
      console.error("[Admin Translate Error]:", msg);
      return NextResponse.json(
        { error: `Không thể dịch tự động lúc này: ${msg}` },
        { status: 502 }
      );
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const translated = JSON.parse(rawText);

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
