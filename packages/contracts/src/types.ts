import type { Locale } from "./locale";
import type { AdminRole } from "./rbac";

export type ProductCategory = "all" | "craft" | "agri" | "heritage" | "eco";

export interface TraceabilityStep {
  step: string;
  detail: string;
}

export interface TourStoryBlock {
  heading: string;
  body: string;
}

export interface TourHotspotStep {
  label: string;
  title: string;
  detail: string;
}

export interface TourMetric {
  value: string;
  label: string;
}

export interface PublicProductDTO {
  id?: string;
  slug: string;
  locale: Locale;
  name: string;
  category: Exclude<ProductCategory, "all">;
  categoryLabel: string;
  categoryColor: string;
  origin: string;
  verified: boolean;
  verifiedLabel: string;
  image: string;
  summary: string;
  story: string;
  ttsScript: string;
  ttsAudioUrl?: string;
  producer: string;
  moq: string;
  certification: string;
  traceabilityCode: string;
  traceabilitySteps: TraceabilityStep[];
  /** Master lossless/high-fidelity GLB (Meshopt + KTX2 UASTC) */
  glb: string;
  /** Optional lighter GLB for constrained devices/networks */
  glbMobile?: string;
  /** iOS AR Quick Look USDZ */
  usdz?: string;
  glbInfo: {
    triangles: string;
    dimensions: string;
    format: string;
  };
}

export interface PublicTourSceneDTO {
  id: string;
  locale: Locale;
  number: string;
  title: string;
  tagline: string;
  location: string;
  zone: string;
  zoneColor: string;
  thumbnail: string;
  tourUrl: string;
  description: string;
  intro: string;
  storyLead: string;
  storyBlocks: TourStoryBlock[];
  steps: TourHotspotStep[];
  metrics: TourMetric[];
  ttsScript: string;
  ttsAudioUrl?: string;
  relatedProductSlugs: string[];
}

export interface AdminUserDTO {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface MediaJobDTO {
  id: string;
  type: "CONVERT_3D" | "EXTRACT_TOUR_360" | "RENDER_TTS" | "CLEANUP_PREFIX";
  status: "QUEUED" | "PROCESSING" | "DONE" | "FAILED";
  progress: number;
  attempts: number;
  entityType: string;
  entityId: string | null;
  sourceKey: string;
  resultJson: Record<string, unknown> | null;
  errorLog: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}
