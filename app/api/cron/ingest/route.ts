import { NextRequest, NextResponse } from "next/server";
import { runIngestion } from "@/lib/ingestion/pipeline";

export const maxDuration = 60;

// Vercel Cron target (see vercel.json). Note: Vercel Hobby caps
// serverless function duration at 60s, which may not be enough for a
// large ingestion run. README recommends the GitHub Actions workflow
// (scripts/ingest.ts) as the primary $0 daily scheduler instead; this
// route is kept as a lighter-weight alternative / manual fallback.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization");
  if (!secret || header !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const stats = await runIngestion("CRON");
  return NextResponse.json(stats);
}
