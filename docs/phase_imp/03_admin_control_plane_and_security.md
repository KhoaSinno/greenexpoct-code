# Phase 3 — Admin Control Plane & Security Hardening

> **Runtime:** `apps/admin-api` (`@greenexpo/admin-api`)  
> **Production Domain:** `https://admin.canthogreenexpo.com` (Container Port `3001`)  
> **Security Baseline:** `security-review` checklist (Fail-Fast Secrets, CSRF, RBAC, Rate Limiting, Audit Logging, Security Headers)

---

## 1. Security Architecture (`src/lib/auth.ts` & `src/proxy.ts`)

1. **Zero Hardcoded Secret/Password Fallbacks in Production:**
   - `getJwtSecretBytes()` throws a fatal error in `NODE_ENV=production` if `JWT_SECRET` is missing or shorter than 32 characters.
   - `authenticateAdmin()` authenticates exclusively against PostgreSQL `AdminUser` (`bcrypt` cost 12); no plaintext env fallback exists.
2. **Defense-in-Depth Auth Guard:**
   - **Layer 1 (`src/proxy.ts`):** Edge/Next.js 16 proxy verifies `ctge_admin_session` HttpOnly cookie (`HS256`, audience `ctge-admin-plane`) on every page and API route except `/login`, `/api/health`, `/api/admin/auth/login`, and `/api/admin/auth/logout`.
   - **Layer 2 (`requirePermission(req, permission)`):** Every API route handler independently verifies CSRF, JWT signature, Redis/DB `tokenVersion` + `isActive`, and RBAC permission before touching data.
3. **Instant Session Revocation (RBAC):**
   - Suspending an `ADMIN` or resetting their password increments `AdminUser.tokenVersion` and immediately updates Redis (`ctge:auth:ver:<adminId>`). Active cookies are rejected on the very next request.
4. **CSRF Protection (`verifyCsrf`):**
   - Enforced on all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) using Fetch Metadata (`Sec-Fetch-Site: same-origin | none`) with `Origin` vs `Host` fallback.
5. **Distributed Brute-Force Protection:**
   - `/api/admin/auth/login` enforces 5 attempts per 15 minutes per client IP (`cf-connecting-ip` / `x-forwarded-for`) via Redis (`checkDistributedRateLimit`).
6. **Hardened Response Headers (`next.config.ts`):**
   - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `robots: noindex, nofollow`.

---

## 2. Control Plane API Reference

| Endpoint | Methods | Required Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | Liveness check (`service`, `db`, `redis`, `storage`) |
| `/api/admin/auth/login` | `POST` | CSRF + Rate Limit | Authenticates `SUPER_ADMIN` / `ADMIN`, sets HttpOnly cookie, writes `AuditLog` |
| `/api/admin/auth/logout` | `POST` | CSRF | Clears session cookie |
| `/api/admin/auth/me` | `GET` | Authenticated | Returns active session profile & role |
| `/api/admin/users` | `GET`, `POST` | `users:read` / `users:manage` (`SUPER_ADMIN`) | Lists admin accounts; creates client `ADMIN` accounts |
| `/api/admin/users/[id]` | `PATCH` | `users:manage` (`SUPER_ADMIN`) | Updates name, suspends/activates, resets password, revokes session via Redis |
| `/api/admin/audit` | `GET` | `audit:read` (`SUPER_ADMIN`) | Reads recent security & content audit logs |
| `/api/admin/products` | `GET`, `POST` | `products:read` / `products:write` | Lists & creates bilingual (`vi`/`en`) 3D products |
| `/api/admin/products/[id]` | `GET`, `PUT`, `DELETE` | `products:*` | Updates/deletes products & syncs public cache |
| `/api/admin/tours` | `GET`, `POST` | `tours:read` / `tours:write` | Lists & creates bilingual (`vi`/`en`) 360° tour scenes |
| `/api/admin/tours/[id]` | `PUT`, `DELETE` | `tours:*` | Updates/deletes tours, linked products & syncs public cache |
| `/api/admin/upload/presign` | `POST` | `media:upload` | Issues `ContentLength`-locked Cloudflare R2 presigned `PUT` URLs |
| `/api/admin/jobs` & `/[id]` | `GET`, `POST` | `media:read` / `media:upload` | Enqueues & tracks BullMQ `MediaJob` progress (`%`) |

---

## 3. Cache Synchronization (`syncPublicCache`)

Whenever an admin creates, updates, or deletes a `Product` or `TourScene`:
1. `invalidateCatalogCache()` clears `ctge:catalog:*` keys in Redis.
2. `admin-api` sends an authenticated internal `POST` (`x-revalidate-secret`) to `PUBLIC_INTERNAL_URL/api/internal/revalidate` so `apps/web` revalidates affected Next.js routes immediately.

---

## 4. Admin UI Pages

- `/login`: Clean credential login form with error feedback.
- `/`: Role-aware dashboard showing counts (`products`, `tours`, active `mediaJobs`, and `SUPER_ADMIN`-only `admins` card & RBAC status).
- `/users`: `SUPER_ADMIN`-only account management UI to create client `ADMIN` accounts and suspend/revoke sessions in one click.
