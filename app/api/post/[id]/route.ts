import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { POST_STATUS } from "@/constants/post";
import { hasWorkspacePermission } from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { ScheduledPost } from "@/lib/models";
import { serializePostDoc } from "@/lib/serializers";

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

    const { content, images, scheduledAt, status } = await request.json();

    const updateData: Record<string, unknown> = {};
    if (typeof content === "string" && content.trim()) {
      updateData.content = content;
    }
    if (Array.isArray(images)) updateData.images = images;
    if (scheduledAt) updateData.scheduled_at = new Date(scheduledAt);
    updateData.status =
      status === POST_STATUS.DRAFT ? POST_STATUS.DRAFT : POST_STATUS.QUEUE;

    const updated = await ScheduledPost.findOneAndUpdate(
      { _id: id, user_id: user._id },
      { $set: updateData },
      { new: true }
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
