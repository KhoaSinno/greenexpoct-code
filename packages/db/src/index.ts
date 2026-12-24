import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prismaRw?: PrismaClient;
  prismaRo?: PrismaClient;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL?.trim() ||
      process.env.DATABASE_READONLY_URL?.trim()
  );
}

/**
 * Full Read/Write Prisma client (used by admin-api & media-worker).
 */
export const prisma: PrismaClient =
  globalForPrisma.prismaRw ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

/**
 * Least-privilege Read-Only Prisma client (used by public apps/web).
 * Uses DATABASE_READONLY_URL when configured, otherwise falls back to DATABASE_URL.
 */
export const prismaReadOnly: PrismaClient =
  globalForPrisma.prismaRo ??
  (process.env.DATABASE_READONLY_URL?.trim()
    ? new PrismaClient({
        datasources: {
          db: { url: process.env.DATABASE_READONLY_URL.trim() },
        },
        log:
          process.env.NODE_ENV === "development"
            ? ["error", "warn"]
            : ["error"],
      })
    : prisma);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaRw = prisma;
  globalForPrisma.prismaRo = prismaReadOnly;
}

export * from "@prisma/client";
