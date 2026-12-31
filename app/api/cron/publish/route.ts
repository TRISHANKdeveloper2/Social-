import { NextRequest, NextResponse } from "next/server";
import { processDueScheduledPosts } from "@/lib/social-publisher";

export const dynamic = "force-dynamic";

async function handleCron(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const authHeader = request.headers.get("authorization");
    const querySecret = request.nextUrl.searchParams.get("secret");
    if (authHeader !== `Bearer ${secret}` && querySecret !== secret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const summary = await processDueScheduledPosts();
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    console.error("Cron publish error:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to process scheduled posts" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
