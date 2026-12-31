import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireAuth } from "@/lib/auth/session";
import { ScheduledPost } from "@/lib/models";
import { ensureActiveWorkspace } from "@/lib/workspaces";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { activeWorkspaceId } = await ensureActiveWorkspace(user);

    const channelIds = request.nextUrl.searchParams
      .getAll("channelIds")
      .flatMap((value) => value.split(","))
      .filter((id) => mongoose.isValidObjectId(id));

    const baseFilter: Record<string, unknown> = {
      user_id: user._id,
      workspace_id: activeWorkspaceId,
    };
    if (channelIds.length > 0) {
      baseFilter.user_channel_id = {
        $in: channelIds.map((id) => new mongoose.Types.ObjectId(id)),
      };
    }

    const [totalDrafts, totalQueue, totalPublished, totalFailed] =
      await Promise.all([
        ScheduledPost.countDocuments({ ...baseFilter, status: "draft" }),
        ScheduledPost.countDocuments({ ...baseFilter, status: "queue" }),
        ScheduledPost.countDocuments({ ...baseFilter, status: "published" }),
        ScheduledPost.countDocuments({ ...baseFilter, status: "failed" }),
      ]);

    return NextResponse.json({
      totalDrafts,
      totalQueue,
      totalPublished,
      totalFailed,
    });
  } catch (err) {
    console.error("Server error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
