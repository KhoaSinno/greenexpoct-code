# CANTHO GREEN EXPO 2027 — Monorepo (`greenexpoct-code`)

High-traffic, security-hardened 3-Runtime Monorepo for **CANTHO GREEN EXPO 2027** (3D/AR Product Showcase, Ultra-Sharp 360° Virtual Tours, Bilingual VI/EN + Pre-rendered TTS, 2-Tier RBAC CMS).

## Architecture (3 Isolated Dokploy Runtimes)

```text
apps/
├── web/            # Public Exhibition (canthogreenexpo.com) — Read-Only, VI/EN, Redis Cache + Anti-Stampede, Multi-Device (Mobile / iPad / Z Fold / Desktop)
├── admin-api/      # Admin Control Plane (admin.canthogreenexpo.com) — RBAC (SUPER_ADMIN / ADMIN), CSRF, Redis Session Revocation, R2 Presign, AuditLog
└── media-worker/   # Internal Worker — BullMQ + Blender 4.2 LTS + gltf-transform (Meshopt + KTX2 UASTC Lossless) + Streaming 360° Unzip + Pre-rendered VI/EN TTS

packages/
├── contracts/      # @greenexpo/contracts — Zod Schemas, RBAC Matrix, i18n Locale Resolver, DTOs
├── db/             # @greenexpo/db — Prisma 6 Schema, Read-Only/RW Clients, Redis Cache/RateLimit, BullMQ Queue
└── storage/        # @greenexpo/storage — Cloudflare R2 / MinIO / Local S3-Compatible Adapter
```

## Quick Start (Local Development)

```powershell
pnpm install
pnpm db:generate
pnpm db:push
pnpm db:seed

# Run individually in separate terminals:
pnpm dev:web      # http://localhost:3000
pnpm dev:admin    # http://localhost:3001
pnpm dev:worker   # BullMQ / Postgres Media Worker
```

## Production Deployment (Dokploy — 4 vCPU / 8 GB RAM)

Use [deploy/dokploy-stack.yml](./deploy/dokploy-stack.yml) or configure the 3 Dockerfiles (`apps/web/Dockerfile`, `apps/admin-api/Dockerfile`, `apps/media-worker/Dockerfile`) alongside PostgreSQL 16, Redis 7 (`--maxmemory-policy noeviction`), and Cloudflare R2 (`cdn.canthogreenexpo.com`).
