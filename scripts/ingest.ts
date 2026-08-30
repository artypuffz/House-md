// Standalone ingestion entrypoint — recommended for daily scheduling via
// GitHub Actions (free minutes, no serverless function duration limit),
// but also runnable locally with `npm run ingest`.
//
// Usage: npx tsx scripts/ingest.ts

// Standalone scripts must load .env explicitly — tsx does not do this
// automatically the way `next dev`/`next build` does.
import "dotenv/config";
import { runIngestion } from "@/lib/ingestion/pipeline";
import { prisma } from "@/lib/db";

async function main() {
  console.log("[ingest] Starting ingestion run...");
  const stats = await runIngestion("CRON");
  console.log("[ingest] Done:", JSON.stringify(stats, null, 2));
  if (stats.status === "FAILED") {
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error("[ingest] Fatal error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
