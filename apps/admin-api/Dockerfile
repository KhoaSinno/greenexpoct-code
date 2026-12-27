# =====================================================================
# CANTHO GREEN EXPO 2027 — Admin Control Plane (apps/admin-api)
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
COPY apps/admin-api/package.json ./apps/admin-api/

RUN pnpm install --filter @greenexpo/admin-api... --no-frozen-lockfile

COPY packages/contracts ./packages/contracts
COPY packages/storage ./packages/storage
COPY packages/db ./packages/db
COPY apps/admin-api ./apps/admin-api

RUN pnpm --filter @greenexpo/db db:generate
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @greenexpo/admin-api build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/admin-api/public ./apps/admin-api/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/admin-api/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/admin-api/.next/static ./apps/admin-api/.next/static

USER nextjs
EXPOSE 3001
CMD ["node", "apps/admin-api/server.js"]
