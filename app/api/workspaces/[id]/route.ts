import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/session";
import {
  Idea,
  ScheduledPost,
  User,
  UserChannel,
  Workspace,
} from "@/lib/models";
import { ensureActiveWorkspace, serializeWorkspace } from "@/lib/workspaces";

const patchWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(200).optional(),
});

export async function PATCH(
  request: NextRequest,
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

    const body = await request.json();
    const parsed = patchWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const ws = await Workspace.findOne({ _id: id, ownerId: user._id });
    if (!ws) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 }
      );
    }

    if (parsed.data.name) ws.name = parsed.data.name;
    if (parsed.data.description !== undefined) {
      ws.description = parsed.data.description;
    }

    await ws.save();
    return NextResponse.json({ workspace: serializeWorkspace(ws) });
  } catch (err) {
    console.error("Update workspace error:", err);
    return NextResponse.json(
      { error: "Failed to update workspace" },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    const ws = await Workspace.findOne({ _id: id, ownerId: user._id });
    if (!ws) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 }
      );
    }

    if (ws.isDefault) {
      return NextResponse.json(
        { error: "Cannot delete your default workspace" },
        { status: 400 }
      );
    }

    await Promise.all([
      ScheduledPost.deleteMany({ user_id: user._id, workspace_id: ws._id }),
      Idea.deleteMany({ user_id: user._id, workspace_id: ws._id }),
      UserChannel.deleteMany({ user_id: user._id, workspace_id: ws._id }),
      Workspace.deleteOne({ _id: ws._id, ownerId: user._id }),
    ]);

    if (
      user.activeWorkspaceId &&
      user.activeWorkspaceId.toString() === ws._id.toString()
    ) {
      const { activeWorkspace } = await ensureActiveWorkspace(user);
      await User.updateOne(
        { _id: user._id },
        { $set: { activeWorkspaceId: activeWorkspace._id } }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete workspace error:", err);
    return NextResponse.json(
      { error: "Failed to delete workspace" },
      { status: 500 }
    );
  }
}
