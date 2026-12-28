import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import fs from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

let cachedFonts: {
  latin: ArrayBuffer;
  vietnamese: ArrayBuffer;
} | null = null;

async function loadFonts() {
  if (cachedFonts) return cachedFonts;
  const fontsDir = path.join(process.cwd(), "public", "fonts");
  const [latinBuf, vnBuf] = await Promise.all([
    fs.readFile(path.join(fontsDir, "inter-tight-latin-700-normal.woff")),
    fs.readFile(path.join(fontsDir, "inter-tight-vietnamese-700-normal.woff")),
  ]);
  cachedFonts = {
    latin: latinBuf.buffer.slice(
      latinBuf.byteOffset,
      latinBuf.byteOffset + latinBuf.byteLength
    ),
    vietnamese: vnBuf.buffer.slice(
      vnBuf.byteOffset,
      vnBuf.byteOffset + vnBuf.byteLength
    ),
  };
  return cachedFonts;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = (
    searchParams.get("title") ||
    "CANTHO GREEN EXPO 2027 — Triển lãm Số 3D · AR · 360°"
  ).slice(0, 140);
  const category = (
    searchParams.get("category") || "CANTHO GREEN EXPO 2027"
  ).slice(0, 60);

  let fonts:
    | { name: string; data: ArrayBuffer; weight: 700; style: "normal" }[]
    | undefined;
  try {
    const loaded = await loadFonts();
    fonts = [
      {
        name: "InterTight",
        data: loaded.latin,
        weight: 700,
        style: "normal",
      },
      {
        name: "InterTightVN",
        data: loaded.vietnamese,
        weight: 700,
        style: "normal",
      },
    ];
  } catch {
    fonts = undefined;
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #002A15 0%, #0A3A14 55%, #105000 100%)",
          color: "#FAF4EE",
          fontFamily: "InterTightVN, InterTight, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              background: "rgba(255, 207, 130, 0.16)",
              border: "1px solid rgba(255, 207, 130, 0.45)",
              borderRadius: "999px",
              padding: "10px 24px",
              fontSize: "22px",
              fontWeight: 700,
              color: "#FFCF82",
            }}
          >
            {category}
          </div>
          <div
            style={{
              fontSize: "20px",
              fontWeight: 700,
              color: "#C6EA8F",
              letterSpacing: "1px",
            }}
          >
            canthogreenexpo.com
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "1020px",
          }}
        >
          <div
            style={{
              fontSize: title.length > 75 ? "46px" : "56px",
              fontWeight: 700,
              lineHeight: 1.2,
              color: "#FFFFFF",
            }}
          >
            {title}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255, 255, 255, 0.18)",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#D9E2DB",
          }}
        >
          <span>CANTHO GREEN EXPO 2027 · Thành phố Cần Thơ</span>
          <span style={{ color: "#FFCF82" }}>3D · AR · Tour 360° · Tin tức</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    }
  );
}
