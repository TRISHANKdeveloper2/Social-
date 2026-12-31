import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { hasWorkspacePermission } from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { Idea } from "@/lib/models";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const canManageIdeas = await hasWorkspacePermission(user, "ideas:manage");
    if (!canManageIdeas) {
      return NextResponse.json(
        { error: "Your role does not have permission to delete ideas." },
        { status: 403 }
      );
    }

    const { id } = await params;
    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Missing idea ID" }, { status: 400 });
    }

    const deleted = await Idea.findOneAndDelete({
      _id: id,
      user_id: user._id,
    });

    if (!deleted) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error("Error deleting idea:", err);
    return NextResponse.json(
      { error: "Failed to delete idea" },
      { status: 500 }
    );
  }
}