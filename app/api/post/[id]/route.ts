import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { POST_STATUS } from "@/constants/post";
import { hasWorkspacePermission } from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { ScheduledPost } from "@/lib/models";
import { serializePostDoc } from "@/lib/serializers";
import { validateExternalMediaUrl } from "@/lib/media-url";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { user, error } = await requireAuth();
    if (error) return error;

    const canCreate = await hasWorkspacePermission(user, "posts:create");
    if (!canCreate) {
      return NextResponse.json(
        { error: "Your role does not have permission to edit posts." },
        { status: 403 }
      );
    }

    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }

    const { content, images, video_url, videoUrl, scheduledAt, status } =
      await request.json();

    const updateData: Record<string, unknown> = {};
    if (typeof content === "string" && content.trim()) {
      updateData.content = content;
    }
    if (Array.isArray(images)) updateData.images = images;
    if (video_url !== undefined || videoUrl !== undefined) {
      try {
        updateData.video_url = validateExternalMediaUrl(video_url ?? videoUrl);
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error ? err.message : "Invalid video URL provided",
          },
          { status: 400 }
        );
      }
    }
    if (scheduledAt) updateData.scheduled_at = new Date(scheduledAt);
    updateData.status =
      status === POST_STATUS.DRAFT ? POST_STATUS.DRAFT : POST_STATUS.QUEUE;
    updateData.error_message = null;

    const updated = await ScheduledPost.findOneAndUpdate(
      { _id: id, user_id: user._id },
      { $set: updateData },
      { returnDocument: "after" }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({ post: serializePostDoc(updated) });
  } catch (err) {
    console.error("Error updating post:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { user, error } = await requireAuth();
    if (error) return error;

    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }

    const deleted = await ScheduledPost.findOneAndDelete({
      _id: id,
      user_id: user._id,
    });

    if (!deleted) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error deleting post:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
