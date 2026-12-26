# Phase 5 — Dokploy VPS Deployment, Cloudflare R2 & Live Verification

> **VPS IPv4:** `149.56.44.22` (`4 vCPU / 8 GB RAM`)  
> **Dokploy Project:** `CanTho-GreenExpo` → Environment `production`  
> **GitHub Repository:** `https://github.com/KhoaSinno/greenexpoct-code.git` (Branch `main`)

---

## 1. DNS Configuration (Mắt Bão)

| Host | Type | Value | TTL | Target Service |
| :--- | :---: | :--- | :---: | :--- |
| `@` | `A` | `149.56.44.22` | `300` | `fe` (`canthogreenexpo.com`, Port `3000`, Let's Encrypt HTTPS) |
| `www` | `A` | `149.56.44.22` | `300` | `fe` (`www.canthogreenexpo.com`, Port `3000`, Let's Encrypt HTTPS) |
| `admin` | `A` | `149.56.44.22` | `300` | `admin-api` (`admin.canthogreenexpo.com`, Port `3001`, Let's Encrypt HTTPS) |

---

## 2. Deployed Dokploy Services (5 Services — All Active)

| Service Name | Type | Build / Image | Port / Domain | Key Env Vars |
| :--- | :--- | :--- | :--- | :--- |
| **`postgres`** | Database | `postgres:16-alpine` (or `18`) | Internal `5432` | DB `cantho_green_expo`, User `ctge_admin` |
| **`redis`** | Database | `redis:7-alpine` *(default `noeviction`)* | Internal `6379` *(External Port blank)* | Internal password auth |
| **`fe`** | Application | Root `Dockerfile` (builds `apps/web`) | `3000` · `canthogreenexpo.com` | `DATABASE_URL`, `REDIS_URL`, `REVALIDATE_SECRET`, `STORAGE_DRIVER=r2`, `MEDIA_CDN_BASE_URL` *(no R2 secret keys)* |
| **`admin-api`** | Application | `apps/admin-api/Dockerfile` (Context `.`) | `3001` · `admin.canthogreenexpo.com` | `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` (>=32 chars), `REVALIDATE_SECRET`, `PUBLIC_INTERNAL_URL`, `STORAGE_DRIVER=r2`, `R2_*`, `MEDIA_CDN_BASE_URL` |
| **`media-worker`** | Application | `apps/media-worker/Dockerfile` (Context `.`) | Internal only (No domain) | `DATABASE_URL`, `REDIS_URL`, `WORKER_CONCURRENCY=1`, `STORAGE_DRIVER=r2`, `R2_*`, `MEDIA_CDN_BASE_URL`, RAM limit `2560MB` |

---

## 3. Cloudflare R2 Production Configuration

- **Bucket:** `cantho-green-expo` · **Location:** `Asia-Pacific (APAC)` · **Storage Class:** `Standard`
- **Public Access:** Enabled (`Public Development URL: https://pub-*.r2.dev`, upgradeable to `https://cdn.canthogreenexpo.com` by changing only `MEDIA_CDN_BASE_URL`).
- **CORS Policy:** Allows `GET`, `HEAD`, `PUT` from `https://canthogreenexpo.com`, `https://www.canthogreenexpo.com`, `https://admin.canthogreenexpo.com`, `http://localhost:3000`, `http://localhost:3001`.
- **Lifecycle Rule:** `cleanup-raw-uploads` deletes objects under prefix `raw/` after `7 days`.
- **API Token:** Scoped `Object Read & Write` restricted strictly to bucket `cantho-green-expo`.

---

## 4. Database Initialization & Seed Runbook

Executed once inside `media-worker` Dokploy Terminal (which bundles `pnpm`, `prisma`, and `tsx`):

```bash
cd /app
pnpm db:push
SUPER_ADMIN_EMAIL="superadmin@canthogreenexpo.com" \
SUPER_ADMIN_PASSWORD="<strong-secret-password>" \
pnpm db:seed
```

---

## 5. Production Verification Results (Verified Live)

| Check | Endpoint / Command | Expected & Verified Result |
| :--- | :--- | :--- |
| Public Web Health | `GET https://canthogreenexpo.com/api/health` | `200 OK` · `{"ok":true,"service":"web","db":"ok","redis":"ok"}` |
| Bilingual EN Auto-Detect | `GET https://canthogreenexpo.com` (`Accept-Language: en-US`) | `200 OK` · Full English UI + English DB products & tours |
| Public/Admin Isolation | `GET https://canthogreenexpo.com/admin` | `404 Not Found` |
| Admin Control Plane Health | `GET https://admin.canthogreenexpo.com/api/health` | `200 OK` (Strict Let's Encrypt SSL) · `{"ok":true,"service":"admin-api","db":"ok","redis":"ok","storage":"r2"}` |
| Admin Login UI | `GET https://admin.canthogreenexpo.com/login` | `200 OK` (Strict Let's Encrypt SSL) |
| Local Monorepo Build | `pnpm typecheck && pnpm build` | 7/7 packages typechecked, all 3 runtimes built cleanly |
