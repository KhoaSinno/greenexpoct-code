"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Play, ZoomIn, X, Loader2 } from "lucide-react";
import { parseRichBlocks } from "@/lib/sanitize-html";

interface RichContentRendererProps {
  html: string;
  className?: string;
}

function InlineImageBlock({
  src,
  alt,
  caption,
  width,
  height,
  onZoom,
}: {
  src: string;
  alt: string;
  caption: string;
  width?: number;
  height?: number;
  onZoom: () => void;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Handle SSR-hydrated / already-cached images where onLoad fired before React attached listeners
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  return (
    <figure className="my-4 space-y-2">
      <button
        type="button"
        onClick={onZoom}
        className="group relative block w-full overflow-hidden rounded-[18px] border text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--green)]"
        style={{
          borderColor: "var(--line)",
          background: "var(--surface-2)",
        }}
        aria-label={alt || caption || "Phóng to hình ảnh"}
      >
        {!loaded && (
          <div
            className="gv-shimmer absolute inset-0"
            aria-hidden="true"
          />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`w-full h-auto max-h-[520px] object-cover transition-all duration-300 ease-out group-hover:scale-[1.015] ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
        <span
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-black/55 text-white opacity-85 backdrop-blur-sm transition-all duration-200 group-hover:scale-105 group-hover:opacity-100"
          aria-hidden="true"
        >
          <ZoomIn className="h-4 w-4" />
        </span>
      </button>
      {caption && (
        <figcaption
          className="px-2 text-center text-xs italic"
          style={{ color: "var(--muted)" }}
        >
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

function VideoEmbedFacade({
  provider,
  videoId,
  title,
}: {
  provider: "youtube" | "vimeo";
  videoId: string;
  title: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [frameReady, setFrameReady] = useState(false);

  const iframeSrc =
    provider === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`
      : `https://player.vimeo.com/video/${videoId}?autoplay=1&dnt=1`;

  const thumbUrl =
    provider === "youtube"
      ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      : null;

  return (
    <figure className="my-4 space-y-2">
      <div
        className="relative aspect-video w-full overflow-hidden rounded-[18px] border bg-[#002A15]"
        style={{
          borderColor: "var(--line)",
          boxShadow: "var(--shadow)",
        }}
      >
        {!playing ? (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#002A15] via-[#0A3A14] to-[#105000] cursor-pointer"
            aria-label={title ? `Phát video: ${title}` : "Phát video"}
          >
            {thumbUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={thumbUrl}
                alt={title || "Video thumbnail"}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-black/10 transition-opacity duration-300 group-hover:opacity-80" />
            <div className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-[#002A15]/90 text-[#FFCF82] shadow-2xl ring-2 ring-[#FFCF82]/60 backdrop-blur-sm transition-transform duration-300 ease-out group-hover:scale-110">
              <Play className="ml-1 h-7 w-7 fill-current" />
            </div>
            <span className="absolute bottom-3 left-3 rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
              {provider === "youtube" ? "YouTube" : "Vimeo"}
            </span>
          </button>
        ) : (
          <div className="relative h-full w-full bg-black">
            {!frameReady && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#002A15]">
                <Loader2 className="h-7 w-7 animate-spin text-[#FFCF82]" />
              </div>
            )}
            <iframe
              src={iframeSrc}
              title={title || "Video"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              onLoad={() => setFrameReady(true)}
              className={`h-full w-full border-0 transition-opacity duration-300 ease-out ${
                frameReady ? "opacity-100" : "opacity-0"
              }`}
            />
          </div>
        )}
      </div>
      {title && (
        <figcaption
          className="px-2 text-center text-xs italic"
          style={{ color: "var(--muted)" }}
        >
          {title}
        </figcaption>
      )}
    </figure>
  );
}

export function RichContentRenderer({
  html,
  className = "text-[15.5px] leading-[1.7]",
}: RichContentRendererProps) {
  const blocks = useMemo(() => parseRichBlocks(html), [html]);
  const [lightbox, setLightbox] = useState<{
    src: string;
    alt: string;
    caption: string;
  } | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  return (
    <div className={`space-y-3 ${className}`} style={{ color: "var(--ink)" }}>
      {blocks.map((block, idx) => {
        if (block.type === "html") {
          return (
            <div
              key={idx}
              className="space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h3]:text-base [&_h3]:font-bold [&_strong]:font-bold"
              dangerouslySetInnerHTML={{ __html: block.html }}
            />
          );
        }

        if (block.type === "image") {
          return (
            <InlineImageBlock
              key={idx}
              src={block.src}
              alt={block.alt}
              caption={block.caption}
              width={block.width}
              height={block.height}
              onZoom={() =>
                setLightbox({
                  src: block.src,
                  alt: block.alt,
                  caption: block.caption,
                })
              }
            />
          );
        }

        if (block.type === "video") {
          return (
            <figure key={idx} className="my-4 space-y-2">
              <div
                className="overflow-hidden rounded-[18px] border bg-black"
                style={{
                  borderColor: "var(--line)",
                  boxShadow: "var(--shadow)",
                }}
              >
                <video
                  src={block.src}
                  poster={block.poster}
                  controls
                  playsInline
                  preload="none"
                  className="aspect-video w-full object-contain"
                />
              </div>
              {block.caption && (
                <figcaption
                  className="px-2 text-center text-xs italic"
                  style={{ color: "var(--muted)" }}
                >
                  {block.caption}
                </figcaption>
              )}
            </figure>
          );
        }

        return (
          <VideoEmbedFacade
            key={idx}
            provider={block.provider}
            videoId={block.videoId}
            title={block.title}
          />
        );
      })}

      {/* Smooth Backdrop-Blur Lightbox for Inline Images */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-md"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="gv-fade-scale-in relative max-h-[90dvh] max-w-4xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Đóng ảnh phóng to"
              className="absolute -right-2 -top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#1E2A1F] shadow-xl transition-transform hover:scale-105 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.src}
              alt={lightbox.alt}
              className="max-h-[82dvh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
            {lightbox.caption && (
              <p className="text-center text-xs font-medium text-white/90">
                {lightbox.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
