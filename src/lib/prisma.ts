import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

function resolveDatabaseUrl(): string {
  const isVercel = Boolean(process.env.VERCEL);

  // Use explicit external/local DATABASE_URL when not on Vercel
  if (!isVercel && process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  // On Vercel (read-only /var/task), copy bundled seeded SQLite template to writable /tmp
  const tmpDbPath = "/tmp/barbershop.db";
  if (!fs.existsSync(tmpDbPath)) {
    const candidates = [
      path.join(process.cwd(), "prisma", "template.db"),
      path.join(process.cwd(), "prisma", "dev.db"),
    ];
    const source = candidates.find((p) => fs.existsSync(p));
    if (source) {
      fs.copyFileSync(source, tmpDbPath);
    }
  }

  const resolved = `file:${tmpDbPath}`;
  process.env.DATABASE_URL = resolved;
  return resolved;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const url = resolveDatabaseUrl();
  return new PrismaClient({
    datasources: {
      db: { url },
    },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
