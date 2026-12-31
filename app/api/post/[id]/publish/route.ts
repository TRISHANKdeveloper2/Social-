import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { hasWorkspacePermission } from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { publishPostById } from "@/lib/social-publisher";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { user, error } = await requireAuth();
    if (error) return error;

    const canPublish = await hasWorkspacePermission(user, "posts:publish");
    if (!canPublish) {
      return NextResponse.json(
        { error: "Your role does not have permission to publish posts." },
        { status: 403 }
      );
    }

    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }

    const result = await publishPostById(id, {
      userId: user._id.toString(),
      allowAnyUnpublishedStatus: true,
    });

    if (result.skipped) {
      return NextResponse.json(
        { error: "Post not found or already published" },
        { status: 404 }
      );
    }

    if (!result.published) {
      return NextResponse.json(
        { error: result.error || "Failed to publish post" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      demo: Boolean(result.demo),
      provider: result.provider,
      publishedUrl: result.publishedUrl ?? null,
    });
  } catch (err) {
    console.error("Error publishing post:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
