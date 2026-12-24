import crypto from "crypto";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { prisma } from "@greenexpo/db";
import { sanitizeSlug, uploadBuffer } from "@greenexpo/storage";

const VOICE_MAP: Record<"vi" | "en", string> = {
  vi: "vi-VN-HoaiMyNeural",
  en: "en-US-AriaNeural",
};

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function synthesizeEdgeTts(text: string, locale: "vi" | "en"): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(
    VOICE_MAP[locale],
    OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3
  );
  const { audioStream } = tts.toStream(escapeXml(text));
  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const buf = Buffer.concat(chunks);
  if (buf.byteLength < 256) {
    throw new Error("Edge TTS returned empty audio stream.");
  }
  return buf;
}

/**
 * Pre-renders static MP3 narration to Cloudflare R2 so high-traffic QR visitors
 * download cached CDN audio with zero dependency on live third-party TTS APIs.
 */
export async function processRenderTtsJob(params: {
  entityType: "Product" | "TourScene";
  entityId: string;
  locale: "vi" | "en";
  ttsScript: string;
  slug: string;
  onProgress: (pct: number) => Promise<void>;
}) {
  const cleanText = params.ttsScript.trim();
  if (!cleanText) throw new Error("Empty TTS script.");

  await params.onProgress(20);
  const mp3Buffer = await synthesizeEdgeTts(cleanText, params.locale);
  await params.onProgress(70);

  const hash = crypto
    .createHash("sha256")
    .update(`${params.locale}:${cleanText}`)
    .digest("hex")
    .slice(0, 10);
  const safeSlug = sanitizeSlug(params.slug);
  const folder = params.entityType === "Product" ? "products" : "tours";
  const storageKey = `public/audio/${folder}/${safeSlug}-${params.locale}-${hash}.mp3`;

  await uploadBuffer({
    storageKey,
    buffer: mp3Buffer,
    contentType: "audio/mpeg",
    cacheControl: "public, max-age=31536000, immutable",
  });

  await prisma.$transaction(async (tx) => {
    await tx.mediaAsset.upsert({
      where: { storageKey },
      update: { sizeBytes: BigInt(mp3Buffer.byteLength), status: "ACTIVE" },
      create: {
        storageKey,
        kind: "TTS_AUDIO",
        mimeType: "audio/mpeg",
        sizeBytes: BigInt(mp3Buffer.byteLength),
        status: "ACTIVE",
      },
    });

    if (params.entityType === "Product") {
      await tx.productTranslation.update({
        where: {
          productId_locale: { productId: params.entityId, locale: params.locale },
        },
        data: { ttsAudioKey: storageKey },
      });
    } else {
      await tx.tourSceneTranslation.update({
        where: {
          tourSceneId_locale: {
            tourSceneId: params.entityId,
            locale: params.locale,
          },
        },
        data: { ttsAudioKey: storageKey },
      });
    }
  });

  await params.onProgress(100);
  return { storageKey, sizeBytes: mp3Buffer.byteLength };
}
