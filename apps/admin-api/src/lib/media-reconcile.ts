import { prisma } from "@greenexpo/db";

/**
 * Extracts all Cloudflare R2 storage keys embedded inside rich HTML
 * (via data-storage-key, data-poster-key, or MEDIA_CDN_BASE_URL URLs).
 */
export function extractStorageKeysFromHtml(htmlList: string[]): string[] {
  const keys = new Set<string>();
  const cdnBase = (
    process.env.MEDIA_CDN_BASE_URL ||
    process.env.R2_PUBLIC_URL ||
    ""
  ).replace(/\/+$/, "");

  const dataKeyRegex = /data-(?:storage|poster)-key="([^"]+)"/gi;

  for (const html of htmlList) {
    if (!html) continue;

    let match: RegExpExecArray | null;
    while ((match = dataKeyRegex.exec(html)) !== null) {
      const k = match[1]?.trim().replace(/^\/+/, "");
      if (k) keys.add(k);
    }

    if (cdnBase) {
      const escapedBase = cdnBase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const urlRegex = new RegExp(`${escapedBase}/([^"'\\s<>]+)`, "gi");
      while ((match = urlRegex.exec(html)) !== null) {
        const k = match[1]?.trim().replace(/^\/+/, "");
        if (k) keys.add(k);
      }
    }
  }

  return Array.from(keys);
}

/**
 * Reconciles MediaAsset rows when a Product or TourScene rich description changes
 * or is deleted. Keys still present become ACTIVE; keys removed and no longer
 * referenced by any other Product/Tour become ORPHAN for 1-click R2 cleanup.
 */
export async function reconcileRichMediaAssets(params: {
  previousHtmls: string[];
  nextHtmls: string[];
}): Promise<void> {
  const prevKeys = extractStorageKeysFromHtml(params.previousHtmls);
  const nextKeys = extractStorageKeysFromHtml(params.nextHtmls);
  const nextSet = new Set(nextKeys);

  if (nextKeys.length > 0) {
    await prisma.mediaAsset
      .updateMany({
        where: { storageKey: { in: nextKeys }, status: "ORPHAN" },
        data: { status: "ACTIVE" },
      })
      .catch(() => {});
  }

  const removedCandidates = prevKeys.filter((k) => !nextSet.has(k));
  if (removedCandidates.length === 0) return;

  // Verify none of the removed keys are referenced elsewhere before marking ORPHAN
  const stillUsed = new Set<string>();
  const [otherProducts, otherTours, otherNews] = await Promise.all([
    prisma.productTranslation.findMany({
      where: {
        OR: removedCandidates.map((k) => ({ story: { contains: k } })),
      },
      select: { story: true },
    }),
    prisma.tourSceneTranslation.findMany({
      where: {
        OR: removedCandidates.map((k) => ({ intro: { contains: k } })),
      },
      select: { intro: true },
    }),
    prisma.newsArticleTranslation.findMany({
      where: {
        OR: removedCandidates.map((k) => ({ content: { contains: k } })),
      },
      select: { content: true },
    }),
  ]);

  const allOtherHtml = [
    ...otherProducts.map((p) => p.story),
    ...otherTours.map((t) => t.intro),
    ...otherNews.map((n) => n.content),
  ].join("\n");

  for (const k of removedCandidates) {
    if (allOtherHtml.includes(k)) {
      stillUsed.add(k);
    }
  }

  const orphanKeys = removedCandidates.filter((k) => !stillUsed.has(k));
  if (orphanKeys.length > 0) {
    await prisma.mediaAsset
      .updateMany({
        where: { storageKey: { in: orphanKeys } },
        data: { status: "ORPHAN" },
      })
      .catch(() => {});
  }
}
