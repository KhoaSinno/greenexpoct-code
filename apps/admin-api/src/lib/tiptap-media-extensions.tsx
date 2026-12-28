"use client";

import {
  Node,
  mergeAttributes,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { Trash2, Play, Film } from "lucide-react";

export interface ParsedVideoEmbed {
  provider: "youtube" | "vimeo";
  videoId: string;
}

/**
 * Strict URL parser for YouTube (watch, youtu.be, shorts, embed) and Vimeo.
 * Returns ONLY a validated provider + videoId (never raw iframe HTML).
 */
export function parseVideoEmbedUrl(rawUrl: string): ParsedVideoEmbed | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`
    );
    const host = url.hostname.toLowerCase().replace(/^www\./, "");

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      let id = url.searchParams.get("v") || "";
      if (!id) {
        const parts = url.pathname.split("/").filter(Boolean);
        if (
          (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") &&
          parts[1]
        ) {
          id = parts[1];
        }
      }
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
        return { provider: "youtube", videoId: id };
      }
    }

    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0] || "";
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
        return { provider: "youtube", videoId: id };
      }
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const parts = url.pathname.split("/").filter(Boolean);
      const id =
        parts[0] === "video" ? parts[1] || "" : parts[parts.length - 1] || "";
      if (/^\d{5,15}$/.test(id)) {
        return { provider: "vimeo", videoId: id };
      }
    }
  } catch {
    return null;
  }

  return null;
}

/* ============================================================
   1. FigureImage Node (WebP R2 Image + Inline Caption + Delete)
   ============================================================ */
function FigureImageView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const { src, alt, caption } = node.attrs as {
    src: string;
    alt: string;
    caption: string;
  };

  return (
    <NodeViewWrapper
      as="figure"
      className={`group relative my-3 overflow-hidden rounded-xl border bg-[#faf4ee] transition-all duration-200 ${
        selected
          ? "border-[#105000] ring-2 ring-[#105000]/20"
          : "border-[#eadfd1] hover:border-[#dccdba]"
      }`}
      data-media-type="image"
    >
      <div className="relative overflow-hidden bg-[#f5eee4]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt || caption || ""}
          className="mx-auto max-h-[380px] w-full object-contain transition-transform duration-300"
        />
        <button
          type="button"
          onClick={deleteNode}
          title="Xóa ảnh"
          className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/65 text-white opacity-0 backdrop-blur-xs transition-all duration-200 hover:bg-red-600 group-hover:opacity-100 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="border-t border-[#eadfd1]/70 bg-white px-3 py-1.5">
        <input
          type="text"
          value={caption || ""}
          onChange={(e) =>
            updateAttributes({
              caption: e.target.value,
              alt: e.target.value || alt,
            })
          }
          placeholder="Nhập chú thích ảnh (tùy chọn)..."
          className="w-full bg-transparent text-center text-xs italic text-[#5e6b60] outline-none placeholder:text-[#a89f93]"
        />
      </div>
    </NodeViewWrapper>
  );
}

export const FigureImage = Node.create({
  name: "figureImage",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: "" },
      storageKey: { default: "" },
      alt: { default: "" },
      caption: { default: "" },
      width: { default: 0 },
      height: { default: 0 },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-media-type="image"]',
        getAttrs: (el) => {
          const dom = el as HTMLElement;
          const img = dom.querySelector("img");
          const cap = dom.querySelector("figcaption");
          if (!img) return false;
          return {
            src: img.getAttribute("src") || "",
            storageKey: img.getAttribute("data-storage-key") || "",
            alt: img.getAttribute("alt") || "",
            caption: cap?.textContent?.trim() || "",
            width: Number(img.getAttribute("width")) || 0,
            height: Number(img.getAttribute("height")) || 0,
          };
        },
      },
      {
        tag: "img[src]",
        getAttrs: (el) => {
          const img = el as HTMLElement;
          const src = img.getAttribute("src") || "";
          if (!src || src.startsWith("data:")) return false;
          return {
            src,
            storageKey: img.getAttribute("data-storage-key") || "",
            alt: img.getAttribute("alt") || "",
            caption: "",
            width: Number(img.getAttribute("width")) || 0,
            height: Number(img.getAttribute("height")) || 0,
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const imgAttrs: Record<string, string | number> = {
      src: HTMLAttributes.src || "",
      alt: HTMLAttributes.alt || HTMLAttributes.caption || "",
      loading: "lazy",
      decoding: "async",
    };
    if (HTMLAttributes.storageKey) {
      imgAttrs["data-storage-key"] = HTMLAttributes.storageKey;
    }
    if (Number(HTMLAttributes.width) > 0) {
      imgAttrs.width = Number(HTMLAttributes.width);
    }
    if (Number(HTMLAttributes.height) > 0) {
      imgAttrs.height = Number(HTMLAttributes.height);
    }

    const caption = String(HTMLAttributes.caption || "").trim();
    if (caption) {
      return [
        "figure",
        mergeAttributes({ "data-media-type": "image" }),
        ["img", imgAttrs],
        ["figcaption", {}, caption],
      ];
    }
    return [
      "figure",
      mergeAttributes({ "data-media-type": "image" }),
      ["img", imgAttrs],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(FigureImageView);
  },
});

/* ============================================================
   2. R2Video Node (Short MP4/WebM <= 50MB + Auto WebP Poster)
   ============================================================ */
function R2VideoView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const { src, poster, caption } = node.attrs as {
    src: string;
    poster: string;
    caption: string;
  };

  return (
    <NodeViewWrapper
      as="figure"
      className={`group relative my-3 overflow-hidden rounded-xl border bg-[#0e1912] transition-all duration-200 ${
        selected
          ? "border-[#105000] ring-2 ring-[#105000]/20"
          : "border-[#eadfd1] hover:border-[#dccdba]"
      }`}
      data-media-type="video"
    >
      <div
        className="relative"
        contentEditable={false}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <video
          src={src}
          poster={poster || undefined}
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full bg-black object-contain"
        />
        <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-bold text-[#ffcf82] backdrop-blur-xs">
          <Film className="h-3 w-3" />
          <span>Video R2</span>
        </span>
        <button
          type="button"
          onClick={deleteNode}
          title="Xóa video"
          className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/65 text-white opacity-0 backdrop-blur-xs transition-all duration-200 hover:bg-red-600 group-hover:opacity-100 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="border-t border-[#eadfd1]/70 bg-white px-3 py-1.5">
        <input
          type="text"
          value={caption || ""}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          placeholder="Nhập chú thích video (tùy chọn)..."
          className="w-full bg-transparent text-center text-xs italic text-[#5e6b60] outline-none placeholder:text-[#a89f93]"
        />
      </div>
    </NodeViewWrapper>
  );
}

export const R2Video = Node.create({
  name: "r2Video",
  group: "block",
  atom: true,
  draggable: false,

  addAttributes() {
    return {
      src: { default: "" },
      storageKey: { default: "" },
      poster: { default: "" },
      posterKey: { default: "" },
      caption: { default: "" },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-media-type="video"]',
        getAttrs: (el) => {
          const dom = el as HTMLElement;
          const video = dom.querySelector("video");
          const cap = dom.querySelector("figcaption");
          if (!video) return false;
          return {
            src: video.getAttribute("src") || "",
            storageKey: video.getAttribute("data-storage-key") || "",
            poster: video.getAttribute("poster") || "",
            posterKey: video.getAttribute("data-poster-key") || "",
            caption: cap?.textContent?.trim() || "",
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const videoAttrs: Record<string, string> = {
      src: HTMLAttributes.src || "",
      controls: "controls",
      playsinline: "playsinline",
      preload: "none",
    };
    if (HTMLAttributes.storageKey) {
      videoAttrs["data-storage-key"] = HTMLAttributes.storageKey;
    }
    if (HTMLAttributes.poster) {
      videoAttrs.poster = HTMLAttributes.poster;
    }
    if (HTMLAttributes.posterKey) {
      videoAttrs["data-poster-key"] = HTMLAttributes.posterKey;
    }

    const caption = String(HTMLAttributes.caption || "").trim();
    if (caption) {
      return [
        "figure",
        mergeAttributes({ "data-media-type": "video" }),
        ["video", videoAttrs],
        ["figcaption", {}, caption],
      ];
    }
    return [
      "figure",
      mergeAttributes({ "data-media-type": "video" }),
      ["video", videoAttrs],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(R2VideoView);
  },
});

/* ============================================================
   3. VideoEmbed Node (YouTube / Vimeo Zero-Iframe Facade)
   ============================================================ */
function VideoEmbedView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const { provider, videoId, title } = node.attrs as {
    provider: "youtube" | "vimeo";
    videoId: string;
    title: string;
  };
  const thumb =
    provider === "youtube"
      ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      : null;

  return (
    <NodeViewWrapper
      as="div"
      className={`group relative my-3 overflow-hidden rounded-xl border bg-[#002a15] transition-all duration-200 ${
        selected
          ? "border-[#105000] ring-2 ring-[#105000]/20"
          : "border-[#eadfd1] hover:border-[#dccdba]"
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-[#002a15] via-[#0a3a14] to-[#105000]">
        {thumb && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={thumb}
            alt={title || "Video preview"}
            className="h-full w-full object-cover opacity-85"
          />
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/25">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#002a15]/90 text-[#ffcf82] shadow-lg ring-2 ring-[#ffcf82]/50">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </div>
          <span className="mt-2 rounded-full bg-black/65 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
            {provider === "youtube" ? "YouTube" : "Vimeo"} · {videoId}
          </span>
        </div>
        <button
          type="button"
          onClick={deleteNode}
          title="Xóa video nhúng"
          className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/65 text-white opacity-0 backdrop-blur-xs transition-all duration-200 hover:bg-red-600 group-hover:opacity-100 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="border-t border-[#eadfd1]/70 bg-white px-3 py-1.5">
        <input
          type="text"
          value={title || ""}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="Nhập tiêu đề / chú thích video (tùy chọn)..."
          className="w-full bg-transparent text-center text-xs italic text-[#5e6b60] outline-none placeholder:text-[#a89f93]"
        />
      </div>
    </NodeViewWrapper>
  );
}

export const VideoEmbed = Node.create({
  name: "videoEmbed",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      provider: { default: "youtube" },
      videoId: { default: "" },
      title: { default: "" },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-video-embed="true"]',
        getAttrs: (el) => {
          const dom = el as HTMLElement;
          const provider = dom.getAttribute("data-provider");
          const videoId = dom.getAttribute("data-video-id") || "";
          if ((provider !== "youtube" && provider !== "vimeo") || !videoId) {
            return false;
          }
          return {
            provider,
            videoId,
            title: dom.getAttribute("data-title") || "",
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-video-embed": "true",
        "data-provider": HTMLAttributes.provider || "youtube",
        "data-video-id": HTMLAttributes.videoId || "",
        "data-title": HTMLAttributes.title || "",
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(VideoEmbedView);
  },
});
