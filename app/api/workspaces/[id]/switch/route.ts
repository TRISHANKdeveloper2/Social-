import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireAuth } from "@/lib/auth/session";
import { User, Workspace } from "@/lib/models";
import { serializeWorkspace } from "@/lib/workspaces";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { id } = await params;
    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Invalid workspace ID" },
        { status: 400 }
      );
    }

    const ws = await Workspace.findOne({ _id: id, ownerId: user._id }).lean();
    if (!ws) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 }
      );
    }

    await User.updateOne(
      { _id: user._id },
      { $set: { activeWorkspaceId: ws._id } }
    );

    return NextResponse.json({
      success: true,
      activeWorkspace: serializeWorkspace(ws),
    });
  } catch (err) {
    console.error("Switch workspace error:", err);
    return NextResponse.json(
      { error: "Failed to switch workspace" },
      { status: 500 }
    );
  }
}
