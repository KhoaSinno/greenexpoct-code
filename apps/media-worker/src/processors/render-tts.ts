import crypto from "crypto";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { prisma } from "@greenexpo/db";
import { resolveMediaUrl, sanitizeSlug, uploadBuffer } from "@greenexpo/storage";

const VOICE_MAP: Record<"vi" | "en", string> = {
  vi: "vi-VN-HoaiMyNeural",
  en: "en-US-AriaNeural",
};

// 5-minute circuit breaker so VPS datacenter IP blocks on Edge TTS skip dead waits
let edgeCircuitOpenUntil = 0;
const EDGE_CIRCUIT_COOLDOWN_MS = 5 * 60 * 1000;

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function stripHtmlTags(text: string): string {
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function splitTextForChunks(text: string, maxLen = 175): string[] {
  const sentences = text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?;:,\n])\s+/);

  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (!sentence) continue;
    if (sentence.length > maxLen) {
      if (current) {
        chunks.push(current.trim());
        current = "";
      }
      const words = sentence.split(" ");
      let part = "";
      for (const word of words) {
        if ((part + " " + word).trim().length > maxLen) {
          if (part) chunks.push(part.trim());
          part = word;
        } else {
          part = (part + " " + word).trim();
        }
      }
      if (part) chunks.push(part.trim());
    } else if ((current + " " + sentence).trim().length > maxLen) {
      if (current) chunks.push(current.trim());
      current = sentence;
    } else {
      current = (current + " " + sentence).trim();
    }
  }
  if (current) chunks.push(current.trim());
  return chunks;
}

async function synthesizeViaGoogleFallback(
  text: string,
  locale: "vi" | "en"
): Promise<Buffer> {
  const chunks = splitTextForChunks(text, 175);
  const buffers = await Promise.all(
    chunks.map(async (chunk) => {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${locale}&q=${encodeURIComponent(
        chunk
      )}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        throw new Error(`Google TTS fallback HTTP ${res.status}`);
      }
      return Buffer.from(await res.arrayBuffer());
    })
  );

  const combined = Buffer.concat(buffers);
  if (combined.byteLength < 512) {
    throw new Error("Google TTS fallback returned empty audio.");
  }
  return combined;
}

async function synthesizeViaEdgeOnce(
  text: string,
  locale: "vi" | "en"
): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(
    VOICE_MAP[locale],
    OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3
  );
  const { audioStream } = tts.toStream(escapeXml(text));

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      reject(new Error("Edge TTS timed out after 8s"));
    }, 8_000);

    audioStream.on("data", (chunk: Buffer) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    audioStream.on("end", () => {
      clearTimeout(timer);
      const buf = Buffer.concat(chunks);
      if (buf.byteLength < 512) {
        reject(new Error("Edge TTS returned empty/truncated stream"));
      } else {
        resolve(buf);
      }
    });
    audioStream.on("error", (err: Error) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function synthesizeResilientMp3(
  text: string,
  locale: "vi" | "en"
): Promise<{ buffer: Buffer; engine: "edge" | "google-fallback" }> {
  if (Date.now() > edgeCircuitOpenUntil) {
    try {
      const buffer = await synthesizeViaEdgeOnce(text, locale);
      return { buffer, engine: "edge" };
    } catch (err) {
      console.warn(
        `[MediaWorker][TTS] Edge TTS failed (${err instanceof Error ? err.message : "error"}), opening 5m circuit breaker and switching to Google MP3 fallback.`
      );
      edgeCircuitOpenUntil = Date.now() + EDGE_CIRCUIT_COOLDOWN_MS;
    }
  }

  const buffer = await synthesizeViaGoogleFallback(text, locale);
  return { buffer, engine: "google-fallback" };
}

/**
 * Pre-renders static MP3 narration to Cloudflare R2 with 100% VPS resilience
 * (Edge TTS with 5m circuit breaker + chunked Google TTS MP3 fallback).
 */
export async function processRenderTtsJob(params: {
  entityType: "Product" | "TourScene";
  entityId: string;
  locale: "vi" | "en";
  ttsScript: string;
  slug: string;
  onProgress: (pct: number) => Promise<void>;
}) {
  const cleanText = stripHtmlTags(params.ttsScript).slice(0, 3000);
  if (!cleanText) throw new Error("Empty TTS script.");

  await params.onProgress(20);
  const { buffer: mp3Buffer, engine } = await synthesizeResilientMp3(
    cleanText,
    params.locale
  );
  await params.onProgress(70);

  const hash = crypto
    .createHash("sha256")
    .update(`${params.locale}:${engine}:${cleanText}`)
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
  return {
    storageKey,
    publicUrl: resolveMediaUrl(storageKey),
    sizeBytes: mp3Buffer.byteLength,
    engine,
  };
}
