import { z } from "zod";
import { SUPPORTED_LOCALES } from "./locale";

export const LocaleSchema = z.enum(SUPPORTED_LOCALES);
export const PublishStatusSchema = z.enum(["DRAFT", "PUBLISHED"]);
export const ProductCategorySchema = z.enum(["craft", "agri", "heritage", "eco"]);
export const AdminRoleSchema = z.enum(["SUPER_ADMIN", "ADMIN"]);

export const LoginSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu.").max(128),
});

export const CreateAdminUserSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ."),
  fullName: z.string().trim().min(2).max(100),
  password: z
    .string()
    .min(10, "Mật khẩu phải tối thiểu 10 ký tự.")
    .max(128),
  role: z.literal("ADMIN").default("ADMIN"),
});

export const UpdateAdminUserSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(10).max(128).optional(),
});

export const TraceabilityStepSchema = z.object({
  step: z.string().trim().min(1).max(120),
  detail: z.string().trim().min(1).max(400),
});

export const ProductTranslationInputSchema = z.object({
  locale: LocaleSchema,
  name: z.string().trim().min(2).max(160),
  categoryLabel: z.string().trim().min(1).max(80),
  origin: z.string().trim().min(1).max(120),
  verifiedLabel: z.string().trim().min(1).max(60).default("Đã xác minh"),
  summary: z.string().trim().min(1).max(600),
  story: z.string().trim().min(1).max(25000),
  producer: z.string().trim().max(160).default(""),
  moq: z.string().trim().max(120).default(""),
  certification: z.string().trim().max(240).default(""),
  traceabilitySteps: z.array(TraceabilityStepSchema).max(20).default([]),
  ttsScript: z.string().trim().max(5000).default(""),
  ttsAudioKey: z.string().trim().max(500).nullable().optional(),
});

export const UpsertProductSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug chỉ chứa chữ thường, số và dấu gạch ngang."),
  category: ProductCategorySchema,
  categoryColor: z.string().trim().max(40).default("var(--forest)"),
  verified: z.boolean().default(true),
  traceabilityCode: z.string().trim().max(80).default(""),
  posterKey: z.string().trim().min(1).max(500),
  glbMasterKey: z.string().trim().min(1).max(500),
  glbMobileKey: z.string().trim().max(500).nullable().optional(),
  usdzKey: z.string().trim().max(500).nullable().optional(),
  glbMeta: z.record(z.unknown()).default({}),
  status: PublishStatusSchema.default("DRAFT"),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  translations: z.array(ProductTranslationInputSchema).min(1),
});

export const TourTranslationInputSchema = z.object({
  locale: LocaleSchema,
  title: z.string().trim().min(2).max(160),
  tagline: z.string().trim().max(240).default(""),
  location: z.string().trim().max(160).default(""),
  zone: z.string().trim().max(80).default(""),
  description: z.string().trim().max(1000).default(""),
  intro: z.string().trim().max(15000).default(""),
  storyLead: z.string().trim().max(2000).default(""),
  storyBlocks: z
    .array(
      z.object({
        heading: z.string().trim().min(1).max(160),
        body: z.string().trim().min(1).max(2000),
      })
    )
    .max(12)
    .default([]),
  steps: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        title: z.string().trim().min(1).max(160),
        detail: z.string().trim().min(1).max(500),
      })
    )
    .max(16)
    .default([]),
  metrics: z
    .array(
      z.object({
        value: z.string().trim().min(1).max(40),
        label: z.string().trim().min(1).max(100),
      })
    )
    .max(8)
    .default([]),
  ttsScript: z.string().trim().max(5000).default(""),
  ttsAudioKey: z.string().trim().max(500).nullable().optional(),
});

export const UpsertTourSceneSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  number: z.string().trim().min(1).max(10),
  zoneColor: z.string().trim().max(40).default("var(--forest)"),
  thumbnailKey: z.string().trim().min(1).max(500),
  tourSourceType: z.enum(["EXTERNAL_URL", "ZIP_PACKAGE"]).default("EXTERNAL_URL"),
  tourEntryKey: z.string().trim().min(1).max(1000),
  tourStoragePrefix: z.string().trim().max(500).nullable().optional(),
  status: PublishStatusSchema.default("DRAFT"),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  relatedProductIds: z.array(z.string().trim().min(1)).max(24).default([]),
  translations: z.array(TourTranslationInputSchema).min(1),
});

export const PresignUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  slug: z.string().trim().min(1).max(80).default("asset"),
  prefix: z.string().trim().max(40).optional(),
  purpose: z.enum(["model", "raw-3d", "tour-zip", "image", "audio"]),
  sizeBytes: z.number().int().positive("Dung lượng file phải lớn hơn 0."),
});

export const CreateMediaJobSchema = z.object({
  type: z.enum(["CONVERT_3D", "EXTRACT_TOUR_360", "RENDER_TTS"]),
  entityType: z.enum(["Product", "TourScene"]),
  entityId: z.string().trim().min(1),
  sourceKey: z.string().trim().min(1).max(500),
  options: z
    .object({
      autoGround: z.boolean().default(true),
      losslessKtx2: z.boolean().default(true),
      locale: LocaleSchema.optional(),
      ttsScript: z.string().max(5000).optional(),
      slug: z.string().max(80).optional(),
    })
    .default({}),
});

export const ChangeOwnPasswordSchema = z.object({
  currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."),
  newPassword: z
    .string()
    .min(10, "Mật khẩu mới phải có tối thiểu 10 ký tự.")
    .max(128),
});

export const RegisterMediaAssetSchema = z.object({
  storageKey: z.string().trim().min(1).max(500),
  kind: z.enum([
    "GLB_MASTER",
    "GLB_MOBILE",
    "USDZ",
    "IMAGE",
    "VIDEO",
    "TOUR_ZIP",
    "TTS_AUDIO",
    "RAW_3D",
  ]),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});

export const TranslateContentSchema = z.object({
  entityType: z.enum(["Product", "TourScene", "NewsArticle"]),
  sourceLocale: z.literal("vi").default("vi"),
  targetLocale: z.literal("en").default("en"),
  payload: z.record(z.unknown()),
});

export const NewsCategoryTranslationInputSchema = z.object({
  locale: LocaleSchema,
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(""),
});

export const UpsertNewsCategorySchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug chỉ chứa chữ thường, số và dấu gạch ngang."),
  accentColor: z.string().trim().max(30).default("#105000"),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
  translations: z.array(NewsCategoryTranslationInputSchema).min(1),
});

export const NewsTranslationInputSchema = z.object({
  locale: LocaleSchema,
  title: z.string().trim().min(3).max(200),
  excerpt: z.string().trim().min(5).max(600),
  content: z.string().trim().min(10).max(60000),
  seoTitle: z.string().trim().max(120).default(""),
  seoDescription: z.string().trim().max(320).default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
});

export const UpsertNewsArticleSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug chỉ chứa chữ thường, số và dấu gạch ngang."),
  categoryId: z.string().trim().min(1),
  coverKey: z.string().trim().max(500).default(""),
  authorName: z.string().trim().max(120).default("Ban tổ chức CANTHO GREEN EXPO"),
  sourceName: z.string().trim().max(120).default(""),
  status: PublishStatusSchema.default("DRAFT"),
  isFeatured: z.boolean().default(false),
  isPinned: z.boolean().default(false),
  isSponsored: z.boolean().default(false),
  publishedAt: z.string().datetime().nullable().optional(),
  relatedProductIds: z.array(z.string().trim().min(1)).max(8).default([]),
  relatedTourIds: z.array(z.string().trim().min(1)).max(4).default([]),
  translations: z.array(NewsTranslationInputSchema).min(1),
});
