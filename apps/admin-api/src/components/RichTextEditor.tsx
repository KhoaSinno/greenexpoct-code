"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Heading2,
  Heading3,
  Quote,
  Link2,
  Unlink,
  Undo2,
  Redo2,
  RemoveFormatting,
  ImagePlus,
  PlaySquare,
  X,
  Check,
  Loader2,
  UploadCloud,
} from "lucide-react";
import {
  FigureImage,
  VideoEmbed,
  parseVideoEmbedUrl,
} from "@/lib/tiptap-media-extensions";
import { uploadInlineImage } from "@/lib/editor-media-upload";
import { useToast } from "./ToastProvider";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  slug?: string;
  minHeight?: string;
}

export function RichTextEditor({
  value,
  onChange,
  slug = "exhibit",
  minHeight = "160px",
}: RichTextEditorProps) {
  const toast = useToast();
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [uploading, setUploading] = useState<{
    label: string;
    pct: number;
  } | null>(null);
  const [embedOpen, setEmbedOpen] = useState(false);
  const [embedUrl, setEmbedUrl] = useState("");
  const [embedTitle, setEmbedTitle] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [draggingOver, setDraggingOver] = useState(false);

  const parsedEmbed = parseVideoEmbedUrl(embedUrl);

  async function handleInsertImageFiles(files: File[]) {
    if (!editor || files.length === 0) return;
    for (const file of files) {
      setUploading({ label: "Đang tối ưu WebP & tải ảnh...", pct: 5 });
      try {
        const res = await uploadInlineImage(file, slug, (pct) =>
          setUploading({ label: "Đang tải ảnh lên R2...", pct })
        );
        editor
          .chain()
          .focus()
          .insertContent({
            type: "figureImage",
            attrs: {
              src: res.publicUrl,
              storageKey: res.storageKey,
              alt: "",
              caption: "",
              width: res.width,
              height: res.height,
            },
          })
          .run();
        toast.success("Đã chèn ảnh tối ưu WebP.");
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Không thể tải ảnh lên."
        );
      } finally {
        setUploading(null);
      }
    }
  }

  function handleInsertEmbed() {
    if (!editor || !parsedEmbed) {
      toast.error("Liên kết YouTube hoặc Vimeo chưa hợp lệ.");
      return;
    }
    editor
      .chain()
      .focus()
      .insertContent({
        type: "videoEmbed",
        attrs: {
          provider: parsedEmbed.provider,
          videoId: parsedEmbed.videoId,
          title: embedTitle.trim(),
        },
      })
      .run();
    setEmbedUrl("");
    setEmbedTitle("");
    setEmbedOpen(false);
    toast.success("Đã nhúng video vào mô tả.");
  }

  function handleApplyLink() {
    if (!editor) return;
    const raw = linkUrl.trim();
    if (!raw) {
      editor.chain().focus().unsetLink().run();
      setLinkOpen(false);
      return;
    }
    if (!/^(https?:\/\/|\/)/i.test(raw)) {
      toast.error("Liên kết phải bắt đầu bằng https://, http:// hoặc / (link nội bộ).");
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: raw })
      .run();
    setLinkUrl("");
    setLinkOpen(false);
    toast.success("Đã chèn liên kết.");
  }

  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({
        openOnClick: false,
        autolink: true,
        protocols: ["http", "https"],
        HTMLAttributes: {
          class: "text-[#105000] underline underline-offset-2 font-semibold",
        },
      }),
      FigureImage,
      VideoEmbed,
    ],
    content: value || "",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-sm max-w-none px-3.5 py-2.5 text-sm text-[#1e2a1f] outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:mt-4 [&_h3]:text-base [&_h3]:font-bold [&_h3]:mt-3 [&_blockquote]:border-l-4 [&_blockquote]:border-[#105000] [&_blockquote]:bg-[#faf4ee] [&_blockquote]:pl-3.5 [&_blockquote]:py-2 [&_blockquote]:my-2.5 [&_blockquote]:italic [&_p]:my-1.5",
        style: `min-height: ${minHeight}`,
      },
      handlePaste: (_view, event) => {
        const items = Array.from(event.clipboardData?.items || []);
        const imageFiles = items
          .filter((i) => i.kind === "file" && i.type.startsWith("image/"))
          .map((i) => i.getAsFile())
          .filter((f): f is File => Boolean(f));

        if (imageFiles.length > 0) {
          event.preventDefault();
          void handleInsertImageFiles(imageFiles);
          return true;
        }
        return false;
      },
      handleDrop: (_view, event) => {
        setDraggingOver(false);
        const files = Array.from(event.dataTransfer?.files || []);
        if (files.length === 0) return false;

        const images = files.filter((f) => f.type.startsWith("image/"));

        if (images.length > 0) {
          event.preventDefault();
          void handleInsertImageFiles(images);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  // Sync when switching VI/EN tabs or after Gemini Auto-Translate
  useEffect(() => {
    if (!editor) return;
    const currentHtml = editor.getHTML();
    if (value !== currentHtml) {
      editor.commands.setContent(value || "", false);
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div
        className="w-full rounded-xl border border-[#dccdba] bg-white px-3.5 py-2.5 text-xs text-[#5e6b60]"
        style={{ minHeight }}
      >
        Đang tải trình soạn thảo...
      </div>
    );
  }

  const btn = (active: boolean) =>
    `rounded-lg p-1.5 transition-all duration-150 cursor-pointer disabled:opacity-40 ${
      active
        ? "bg-[#105000] text-white shadow-xs"
        : "text-[#5e6b60] hover:bg-[#eadfd1]/70 hover:text-[#1e2a1f]"
    }`;

  return (
    <div
      className="relative overflow-hidden rounded-xl border border-[#dccdba] bg-white transition-colors duration-200 focus-within:border-[#105000]"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes("Files")) {
          e.preventDefault();
          setDraggingOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setDraggingOver(false);
        }
      }}
      onDrop={() => setDraggingOver(false)}
    >
      {/* Hidden File Input */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (files.length > 0) void handleInsertImageFiles(files);
        }}
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#eadfd1] bg-[#faf4ee] px-2 py-1.5">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btn(editor.isActive("bold"))}
          title="In đậm"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btn(editor.isActive("italic"))}
          title="In nghiêng"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          className={btn(editor.isActive("heading", { level: 2 }))}
          title="Tiêu đề mục (H2 — tạo Mục lục tự động)"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
          className={btn(editor.isActive("heading", { level: 3 }))}
          title="Tiêu đề phụ (H3)"
        >
          <Heading3 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btn(editor.isActive("blockquote"))}
          title="Trích dẫn chuyên gia / nguồn tin"
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            const existing = editor.getAttributes("link").href || "";
            setLinkUrl(existing);
            setEmbedOpen(false);
            setLinkOpen((v) => !v);
          }}
          className={btn(editor.isActive("link") || linkOpen)}
          title="Chèn liên kết nội bộ / dẫn nguồn"
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
        {editor.isActive("link") && (
          <button
            type="button"
            onClick={() => editor.chain().focus().unsetLink().run()}
            className={btn(false)}
            title="Gỡ liên kết"
          >
            <Unlink className="h-3.5 w-3.5" />
          </button>
        )}
        <span className="mx-0.5 h-4 w-px bg-[#dccdba]" />
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btn(editor.isActive("bulletList"))}
          title="Danh sách chấm"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btn(editor.isActive("orderedList"))}
          title="Danh sách số"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <span className="mx-0.5 h-4 w-px bg-[#dccdba]" />

        {/* Media Buttons */}
        <button
          type="button"
          disabled={Boolean(uploading)}
          onClick={() => imageInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#105000] transition-colors hover:bg-[#eaf2e1] disabled:opacity-40 cursor-pointer"
          title="Chèn ảnh (tự nén WebP, hỗ trợ kéo-thả & Ctrl+V)"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Ảnh</span>
        </button>

        <button
          type="button"
          onClick={() => setEmbedOpen((v) => !v)}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
            embedOpen
              ? "bg-[#105000] text-white"
              : "text-[#105000] hover:bg-[#eaf2e1]"
          }`}
          title="Chèn link video YouTube hoặc Vimeo"
        >
          <PlaySquare className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Video</span>
        </button>

        <span className="mx-0.5 h-4 w-px bg-[#dccdba]" />

        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          className={btn(false)}
          title="Hoàn tác"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          className={btn(false)}
          title="Làm lại"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            editor.chain().focus().clearNodes().unsetAllMarks().run()
          }
          className={btn(false)}
          title="Xóa định dạng"
        >
          <RemoveFormatting className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Smooth Animated Upload Progress Pill */}
      {uploading && (
        <div className="flex items-center gap-2.5 border-b border-[#eadfd1] bg-[#eaf2e1]/75 px-3 py-2 text-xs text-[#105000]">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span className="font-semibold">{uploading.label}</span>
          <div className="ml-auto flex items-center gap-2">
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#105000]/15">
              <div
                className="h-full rounded-full bg-[#105000] transition-[width] duration-200 ease-out"
                style={{ width: `${uploading.pct}%` }}
              />
            </div>
            <span className="w-8 text-right font-mono text-[11px] font-bold">
              {uploading.pct}%
            </span>
          </div>
        </div>
      )}

      {/* Smooth Animated Inline Popover for Links */}
      {linkOpen && (
        <div className="border-b border-[#eadfd1] bg-[#faf4ee]/90 p-3 space-y-2 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#105000]">
              Chèn liên kết (Nội bộ / Dẫn nguồn)
            </span>
            <button
              type="button"
              onClick={() => setLinkOpen(false)}
              className="rounded-lg p-1 text-[#5e6b60] hover:bg-[#eadfd1] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleApplyLink();
                }
              }}
              placeholder="VD: /san-pham/ten-san-pham hoặc https://..."
              className="flex-1 min-w-[200px] rounded-lg border border-[#dccdba] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#105000]"
            />
            <button
              type="button"
              onClick={handleApplyLink}
              className="inline-flex items-center gap-1 rounded-lg bg-[#105000] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0a3a14] cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Áp dụng</span>
            </button>
          </div>
        </div>
      )}

      {/* Smooth Animated Inline Popover for YouTube / Vimeo */}
      {embedOpen && (
        <div className="border-b border-[#eadfd1] bg-[#faf4ee]/90 p-3 space-y-2.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#105000]">
              Nhúng video YouTube / Vimeo
            </span>
            <button
              type="button"
              onClick={() => setEmbedOpen(false)}
              className="rounded-lg p-1 text-[#5e6b60] hover:bg-[#eadfd1] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="url"
              value={embedUrl}
              onChange={(e) => setEmbedUrl(e.target.value)}
              placeholder="Dán link YouTube, Shorts hoặc Vimeo..."
              className="rounded-lg border border-[#dccdba] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#105000]"
            />
            <input
              type="text"
              value={embedTitle}
              onChange={(e) => setEmbedTitle(e.target.value)}
              placeholder="Chú thích video (tùy chọn)"
              className="rounded-lg border border-[#dccdba] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#105000]"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            {parsedEmbed ? (
              <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700">
                {parsedEmbed.provider === "youtube" && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={`https://i.ytimg.com/vi/${parsedEmbed.videoId}/default.jpg`}
                    alt=""
                    className="h-7 w-10 rounded object-cover border border-[#dccdba]"
                  />
                )}
                <span>
                  Đã nhận diện{" "}
                  {parsedEmbed.provider === "youtube" ? "YouTube" : "Vimeo"} (
                  {parsedEmbed.videoId})
                </span>
              </div>
            ) : (
              <span className="text-[11px] text-[#5e6b60]">
                Hỗ trợ link youtube.com, youtu.be, Shorts và vimeo.com
              </span>
            )}
            <button
              type="button"
              disabled={!parsedEmbed}
              onClick={handleInsertEmbed}
              className="inline-flex items-center gap-1 rounded-lg bg-[#105000] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#0a3a14] disabled:opacity-40 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Chèn video</span>
            </button>
          </div>
        </div>
      )}

      {/* Editor Surface */}
      <EditorContent editor={editor} />

      {/* Smooth Drag-and-Drop Overlay */}
      {draggingOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#105000] bg-[#eaf2e1]/90 text-[#105000] backdrop-blur-[2px] transition-opacity duration-150">
          <UploadCloud className="h-8 w-8 animate-bounce" />
          <p className="text-xs font-bold">
            Thả ảnh vào đây để chèn (tự động tối ưu WebP)
          </p>
        </div>
      )}
    </div>
  );
}
