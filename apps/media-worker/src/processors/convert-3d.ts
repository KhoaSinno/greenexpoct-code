import fs from "fs/promises";
import os from "os";
import path from "path";
import crypto from "crypto";
import { spawn } from "child_process";
import { Prisma, prisma } from "@greenexpo/db";
import {
  downloadToFile,
  sanitizeSlug,
  uploadFileFromPath,
} from "@greenexpo/storage";

const BLENDER_BIN = process.env.BLENDER_BIN || "blender";
const GLTF_TRANSFORM_BIN = process.env.GLTF_TRANSFORM_BIN || "gltf-transform";
const CONVERT_SCRIPT = path.resolve(
  process.cwd(),
  "scripts",
  "convert_3d.py"
);
const JOB_TIMEOUT_MS = 180_000; // 3 minutes for high-poly lossless 3D

function runProcess(
  bin: string,
  args: string[],
  timeoutMs: number
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      proc.kill("SIGKILL");
    }, timeoutMs);

    proc.stdout.on("data", (d) => {
      stdout += d.toString();
    });
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`Failed to spawn ${bin}: ${err.message}`));
    });

    proc.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut) {
        reject(new Error(`${bin} timed out after ${timeoutMs / 1000}s`));
        return;
      }
      if (code !== 0) {
        reject(
          new Error(
            `${bin} exited with code ${code}: ${stderr.slice(-1200) || stdout.slice(-800)}`
          )
        );
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

/**
 * Lossless / High-Fidelity 3D Optimization:
 * 1. Meshopt geometry compression (100% original triangles preserved, 50-70% smaller transfer).
 * 2. KTX2 UASTC GPU-native textures (near-lossless 4K clarity, 4x-6x less mobile GPU VRAM).
 * Falls back gracefully to raw Blender GLB if gltf-transform/toktx is unavailable locally.
 */
async function optimizeGlbLossless(params: {
  inputGlb: string;
  outputGlb: string;
  losslessKtx2: boolean;
}): Promise<{ meshopt: boolean; ktx2Uastc: boolean; notes: string[] }> {
  const notes: string[] = [];
  let currentPath = params.inputGlb;
  let meshopt = false;
  let ktx2Uastc = false;

  const meshoptPath = params.outputGlb.replace(/\.glb$/, ".meshopt.glb");
  try {
    await runProcess(
      GLTF_TRANSFORM_BIN,
      ["meshopt", currentPath, meshoptPath, "--level", "high"],
      60_000
    );
    currentPath = meshoptPath;
    meshopt = true;
  } catch (err) {
    notes.push(
      `Meshopt skipped (${err instanceof Error ? err.message.slice(0, 120) : "unavailable"})`
    );
  }

  if (params.losslessKtx2) {
    try {
      await runProcess(
        GLTF_TRANSFORM_BIN,
        [
          "uastc",
          currentPath,
          params.outputGlb,
          "--level",
          "2",
          "--rdo",
          "--zstd",
          "18",
        ],
        120_000
      );
      currentPath = params.outputGlb;
      ktx2Uastc = true;
    } catch (err) {
      notes.push(
        `KTX2 UASTC skipped (${err instanceof Error ? err.message.slice(0, 120) : "toktx unavailable"})`
      );
    }
  }

  if (currentPath !== params.outputGlb) {
    await fs.copyFile(currentPath, params.outputGlb);
  }

  return { meshopt, ktx2Uastc, notes };
}

export async function processConvert3DJob(params: {
  jobId: string;
  productId: string;
  sourceKey: string;
  autoGround: boolean;
  losslessKtx2: boolean;
  onProgress: (pct: number) => Promise<void>;
}) {
  const product = await prisma.product.findUnique({
    where: { id: params.productId },
    select: { id: true, slug: true },
  });
  if (!product) throw new Error(`Product not found: ${params.productId}`);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ctge-3d-"));
  try {
    await params.onProgress(10);
    const ext = path.extname(params.sourceKey).replace(".", "").toLowerCase() || "glb";
    const inputPath = path.join(tmpDir, `source.${ext}`);
    const rawGlbPath = path.join(tmpDir, "raw.glb");
    const masterGlbPath = path.join(tmpDir, "master.glb");
    const usdzPath = path.join(tmpDir, "ios.usdz");

    // 1. Stream download source from R2/Local to worker /tmp
    await downloadToFile(params.sourceKey, inputPath);
    await params.onProgress(25);

    let diagnostics: {
      triangles?: number;
      dimensions?: string;
      hasTextures?: boolean;
      usdzExported?: boolean;
      warnings?: string[];
    } = {};

    // 2. If source is already .glb, optimize directly; otherwise convert via Blender 4.2
    if (ext === "glb") {
      await fs.copyFile(inputPath, rawGlbPath);
      diagnostics = { usdzExported: false, warnings: [] };
    } else {
      const args = [
        "--background",
        "--python",
        CONVERT_SCRIPT,
        "--",
        "--input",
        inputPath,
        "--glb",
        rawGlbPath,
        "--usdz",
        usdzPath,
      ];
      if (params.autoGround) args.push("--auto-ground");

      const { stdout } = await runProcess(BLENDER_BIN, args, JOB_TIMEOUT_MS);
      const marker = "CONVERT_RESULT_JSON:";
      const line = stdout.split(/\r?\n/).find((l) => l.startsWith(marker));
      if (!line) {
        throw new Error("Blender finished without diagnostics JSON.");
      }
      diagnostics = JSON.parse(line.slice(marker.length));
    }

    await params.onProgress(55);

    // 3. Lossless GPU optimization (Meshopt + KTX2 UASTC)
    const opt = await optimizeGlbLossless({
      inputGlb: rawGlbPath,
      outputGlb: masterGlbPath,
      losslessKtx2: params.losslessKtx2,
    });
    await params.onProgress(75);

    // 4. Stream upload master GLB (+ optional USDZ) to immutable R2 path
    const safeSlug = sanitizeSlug(product.slug);
    const hash = crypto.randomBytes(4).toString("hex");
    const glbKey = `public/models/${safeSlug}/v${Date.now()}/master-${hash}.glb`;
    const glbUploaded = await uploadFileFromPath({
      storageKey: glbKey,
      filePath: masterGlbPath,
      contentType: "model/gltf-binary",
    });

    let usdzKey: string | null = null;
    let usdzSize = 0;
    if (diagnostics.usdzExported) {
      try {
        const candidateKey = `public/models/${safeSlug}/v${Date.now()}/ios-${hash}.usdz`;
        const usdzUploaded = await uploadFileFromPath({
          storageKey: candidateKey,
          filePath: usdzPath,
          contentType: "model/vnd.usdz+zip",
        });
        usdzKey = candidateKey;
        usdzSize = usdzUploaded.sizeBytes;
      } catch {
        usdzKey = null;
      }
    }

    await params.onProgress(90);

    // 5. Commit atomically to PostgreSQL
    await prisma.$transaction(async (tx) => {
      await tx.mediaAsset.upsert({
        where: { storageKey: glbKey },
        update: { sizeBytes: BigInt(glbUploaded.sizeBytes), status: "ACTIVE" },
        create: {
          storageKey: glbKey,
          kind: "GLB_MASTER",
          mimeType: "model/gltf-binary",
          sizeBytes: BigInt(glbUploaded.sizeBytes),
          status: "ACTIVE",
        },
      });

      if (usdzKey) {
        await tx.mediaAsset.upsert({
          where: { storageKey: usdzKey },
          update: { sizeBytes: BigInt(usdzSize), status: "ACTIVE" },
          create: {
            storageKey: usdzKey,
            kind: "USDZ",
            mimeType: "model/vnd.usdz+zip",
            sizeBytes: BigInt(usdzSize),
            status: "ACTIVE",
          },
        });
      }

      await tx.product.update({
        where: { id: product.id },
        data: {
          glbMasterKey: glbKey,
          usdzKey: usdzKey ?? undefined,
          glbMeta: {
            triangles: diagnostics.triangles ?? "High fidelity",
            dimensions: diagnostics.dimensions ?? "Standard scale",
            format: "Mobile & Desktop",
            meshopt: opt.meshopt,
            ktx2Uastc: opt.ktx2Uastc,
          } as Prisma.InputJsonValue,
        },
      });
    });

    await params.onProgress(100);
    return {
      glbMasterKey: glbKey,
      usdzKey,
      sizeBytes: glbUploaded.sizeBytes,
      optimization: opt,
      diagnostics,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
