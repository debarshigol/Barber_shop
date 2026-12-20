import { execSync } from "child_process";

const dbUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  "";

const directUrl =
  process.env.DIRECT_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  dbUrl;

const env = {
  ...process.env,
  ...(dbUrl ? { DATABASE_URL: dbUrl } : {}),
  ...(directUrl ? { DIRECT_URL: directUrl } : {}),
};

function run(cmd) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: "inherit", env });
}

run("npx prisma generate");

if (dbUrl && (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://"))) {
  console.log("PostgreSQL DATABASE_URL detected — syncing schema & seeding...");
  run("npx prisma db push --skip-generate --accept-data-loss");
  run("npx tsx prisma/seed.ts");
} else {
  console.log("Skipping prisma db push/seed during build (no PostgreSQL DATABASE_URL set yet).");
}

run("npx next build");
