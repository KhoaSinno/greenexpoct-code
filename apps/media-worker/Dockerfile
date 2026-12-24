# =====================================================================
# CANTHO GREEN EXPO 2027 — Isolated Media Worker (2.5 GB RAM tuned)
# Includes: Node 22 + Blender 4.2 LTS + gltf-transform + KTX-Software
# =====================================================================
FROM node:22-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Install Blender, KTX-Software prerequisites, and gltf-transform CLI
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl xz-utils libgl1 libxi6 libxrender1 libxkbcommon0 libsm6 libgomp1 \
    && curl -fsSL https://download.blender.org/release/Blender4.2/blender-4.2.3-linux-x64.tar.xz \
    | tar -xJ -C /opt \
    && ln -s /opt/blender-4.2.3-linux-x64/blender /usr/local/bin/blender \
    && npm install -g @gltf-transform/cli \
    && apt-get purge -y curl xz-utils && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml .npmrc package.json tsconfig.base.json ./
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/storage/package.json ./packages/storage/
COPY packages/db/package.json ./packages/db/
COPY packages/db/prisma ./packages/db/prisma
COPY apps/media-worker/package.json ./apps/media-worker/

RUN pnpm install --filter @greenexpo/media-worker... --no-frozen-lockfile

COPY packages/contracts ./packages/contracts
COPY packages/storage ./packages/storage
COPY packages/db ./packages/db
COPY apps/media-worker ./apps/media-worker

RUN pnpm --filter @greenexpo/db db:generate

WORKDIR /app/apps/media-worker
ENV NODE_ENV=production
CMD ["pnpm", "start"]
