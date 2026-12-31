import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { inngest } from "@/inngest/client";
import { requireAuth } from "@/lib/auth/session";
import { ScheduledPost } from "@/lib/models";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { user, error } = await requireAuth();
    if (error) return error;

    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }

    const post = await ScheduledPost.findOne({
      _id: id,
      user_id: user._id,
    })
      .select("_id status")
      .lean();

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    if (post.status === "published") {
      return NextResponse.json(
        { error: "Post already published" },
        { status: 400 }
      );
    }

    await ScheduledPost.updateOne(
      { _id: id, user_id: user._id },
      {
        $set: {
          status: "queue",
          scheduled_at: new Date(),
        },
      }
    );

    await inngest.send({
      name: "post/publish.requested",
      data: {
        postId: id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error queuing post for publish:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
