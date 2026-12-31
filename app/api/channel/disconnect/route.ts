import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireAuth } from "@/lib/auth/session";
import { UserChannel } from "@/lib/models";

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { userChannelId } = await request.json();
    if (!userChannelId || !mongoose.isValidObjectId(userChannelId)) {
      return NextResponse.json(
        { error: "Valid user channel ID is required" },
        { status: 400 }
      );
    }

    const updated = await UserChannel.findOneAndUpdate(
      { _id: userChannelId, user_id: user._id },
      {
        $set: {
          access_token: null,
          refresh_token: null,
          token_expires_at: null,
          is_connected: false,
          is_active: false,
          is_demo: false,
        },
      },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { error: "User channel not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error disconnecting channel:", err);
    return NextResponse.json(
      { error: "Failed to disconnect channel" },
      { status: 500 }
    );
  }
}