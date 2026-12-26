# Architecture Overview & ADR — CANTHO GREEN EXPO 2027

> **Repository:** `KhoaSinno/greenexpoct-code` (`W:\greencantho\greenexpoct-code`)  
> **Architecture Pattern:** Decoupled 3-Runtime Monorepo (`pnpm` workspaces + `Turborepo`)  
> **Target Environment:** Dokploy VPS (`4 vCPU / 8 GB RAM`) + PostgreSQL 16 + Redis 7 + Cloudflare R2 CDN  
> **Last Updated:** 2026-12-27

---

## 1. Architectural Decision Record (ADR-001): Why 3-Runtime Monorepo?

The initial prototype (`greenct-fe`) ran as a single unified Next.js monolith bundling public pages, admin CMS, and synchronous 360° ZIP extraction in one container. Before entering production for an international diplomatic exhibition (1,000–5,000 concurrent QR scan spikes, high-fidelity 3D models, and multi-resolution 360° virtual tours), we evaluated three topologies:

1. **Single Monolith:** Rejected — synchronous ZIP extraction (`AdmZip` in RAM) risked OOM-killing public pages, and public/admin shared one process, DB user, and secret surface.
2. **3 Separate Repositories (`fe`, `be`, `admin`):** Rejected for current team size — duplicates Prisma types, Zod schemas, and RBAC contracts across repos without operational gain.
3. **Decoupled 3-Runtime Monorepo (Selected):** Single Git source of truth with shared deep modules (`packages/*`) building **3 isolated Docker runtimes** (`apps/*`), separated strictly along **workload** and **security seams**:
   - **`apps/web` (`canthogreenexpo.com`):** Public read-only exhibition runtime. Contains zero `/admin` code or R2 write credentials.
   - **`apps/admin-api` (`admin.canthogreenexpo.com`):** Control plane & RBAC CMS runtime. Isolated subdomain, CSRF protection, distributed rate limiting, audit logging.
   - **`apps/media-worker` (Internal only, no exposed port):** Heavy CPU/RAM media processor (Blender 4.2 LTS, `gltf-transform`, KTX2 UASTC, streaming `yauzl` 360° unzip, pre-rendered TTS).

---

## 2. System Topology

```mermaid
flowchart TB
    QR["Domestic & International Visitors (QR Scan)"] --> CF["DNS / Edge CDN"]
    AdminUser["SUPER_ADMIN / Client ADMIN"] --> CF

    CF -->|"canthogreenexpo.com"| Traefik["Dokploy Traefik Reverse Proxy"]
    CF -->|"admin.canthogreenexpo.com"| Traefik
    CF -->|"Public R2 / CDN URL (3D / 360° / Audio)"| R2["Cloudflare R2 (APAC · Zero Egress)"]

    subgraph VPS["Dokploy VPS (4 vCPU / 8 GB RAM · Private Docker Network)"]
        Traefik --> Web["apps/web (Port 3000 · Read-Only)"]
        Traefik --> AdminAPI["apps/admin-api (Port 3001 · Control Plane)"]
        Web --> Redis[("Redis 7 Alpine<br/>Anti-Stampede Cache · Rate Limit · Revocation · BullMQ")]
        AdminAPI --> Redis
        Web -->|"Read-Only / Cached"| PG[("PostgreSQL 16")]
        AdminAPI -->|"CRUD + AuditLog"| PG
        Redis -->|"BullMQ Queue"| Worker["apps/media-worker (Internal · 2.5 GB RAM Cap)"]
        Worker --> PG
    end

    AdminAPI -->|"ContentLength-Locked Presigned PUT"| R2
    AdminUser -.->|"Direct Browser Upload (Bypasses VPS RAM)"| R2
    Worker -->|"Stream Raw -> Optimize -> Upload Immutable"| R2
```

---

## 3. Workspace Structure

```text
greenexpoct-code/
├── Dockerfile                        # Root Dockerfile (builds apps/web for Dokploy FE auto-deploy)
├── pnpm-workspace.yaml               # Workspace definition + pnpm v11 allowBuilds
├── turbo.json                        # Turborepo task pipeline (db:generate, build, typecheck)
├── tsconfig.base.json                # Shared strict TypeScript config
├── deploy/
│   └── dokploy-stack.yml             # Reference 5-service production stack (4 vCPU / 8 GB RAM)
├── packages/
│   ├── contracts/                    # @greenexpo/contracts — Zod schemas, RBAC matrix, i18n resolver, DTOs
│   ├── db/                           # @greenexpo/db — Prisma 6 schema, RW/RO clients, Redis helpers, BullMQ queue
│   └── storage/                      # @greenexpo/storage — S3-compatible R2/Local deep module (presign + streaming)
└── apps/
    ├── web/                          # @greenexpo/web — Public exhibition (VI/EN, 3D/AR, 360°, Fold/iPad responsive)
    ├── admin-api/                    # @greenexpo/admin-api — Admin CMS, RBAC auth, /users, CRUD & Presign APIs
    └── media-worker/                 # @greenexpo/media-worker — Blender 4.2 + Meshopt/KTX2 + Streaming Unzip + TTS
```

---

## 4. VPS Resource Budget (`4 vCPU / 8 GB RAM`)

| Dokploy Service | Replicas | RAM Limit | CPU Limit | Notes |
| :--- | :---: | :---: | :---: | :--- |
| `fe` (`apps/web`) | 1–2 | 640 MB / replica | 1.2 vCPU | Public SSR/ISR, Redis cached, read-only DB client |
| `admin-api` | 1 | 768 MB | 0.5 vCPU | Admin UI + Control Plane APIs, port `3001` |
| `media-worker` | 1 | 2,560 MB | 1.5 vCPU | Sequential (`WORKER_CONCURRENCY=1`) to protect host RAM |
| `postgres` | 1 | 1,200 MB | 0.5 vCPU | `shared_buffers=384MB`, `max_connections=100` |
| `redis` | 1 | 256 MB | 0.2 vCPU | Default `noeviction` policy for BullMQ safety; strict TTL on cache keys |

---

## 5. Documentation Index

- **[01_monorepo_db_rbac_and_storage.md](./01_monorepo_db_rbac_and_storage.md)** — Shared packages (`contracts`, `db`, `storage`), Prisma 6 bilingual schema, Redis & BullMQ primitives.
- **[02_media_worker_3d_360_tts_pipeline.md](./02_media_worker_3d_360_tts_pipeline.md)** — Lossless 3D (Meshopt + KTX2 UASTC), streaming 360° ZIP extraction, and pre-rendered TTS pipeline.
- **[03_admin_control_plane_and_security.md](./03_admin_control_plane_and_security.md)** — RBAC 2-tier (`SUPER_ADMIN`/`ADMIN`), CSRF, fail-fast secrets, instant session revocation, and Admin API reference.
- **[04_public_web_i18n_and_responsive.md](./04_public_web_i18n_and_responsive.md)** — High-traffic public web, VI/EN auto-detection, full UI dictionary, and Mobile/iPad/Z Fold responsive architecture.
- **[05_dokploy_r2_deployment_and_verification.md](./05_dokploy_r2_deployment_and_verification.md)** — Step-by-step Dokploy deployment, Cloudflare R2 setup, DNS records, DB bootstrap, and live verification.
