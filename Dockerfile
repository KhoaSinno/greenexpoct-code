# =====================================================================
# Root Dockerfile — Builds Public Exhibition Web (apps/web)
# Keeps existing Dokploy FE service auto-deploying seamlessly.
# Separate runtimes:
#   - apps/web/Dockerfile          (Public Exhibition, port 3000)
#   - apps/admin-api/Dockerfile    (Admin Control Plane, port 3001)
#   - apps/media-worker/Dockerfile (Blender + KTX2 + 360° Worker)
# =====================================================================
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS builder
WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml .npmrc package.json tsconfig.base.json ./
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/storage/package.json ./packages/storage/
COPY packages/db/package.json ./packages/db/
COPY packages/db/prisma ./packages/db/prisma
COPY apps/web/package.json ./apps/web/

RUN pnpm install --filter @greenexpo/web... --no-frozen-lockfile

COPY packages/contracts ./packages/contracts
COPY packages/storage ./packages/storage
COPY packages/db ./packages/db
COPY apps/web ./apps/web

RUN pnpm --filter @greenexpo/db db:generate
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @greenexpo/web build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
