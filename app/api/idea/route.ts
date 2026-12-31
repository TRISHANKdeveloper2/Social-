import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { hasWorkspacePermission } from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { Idea, IdeaGroup } from "@/lib/models";
import { serializeIdeaDoc } from "@/lib/serializers";
import { ensureActiveWorkspace } from "@/lib/workspaces";

export async function GET() {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    await ensureBaseSeedData();
    const { activeWorkspaceId } = await ensureActiveWorkspace(user);

    const [ideas, groupDocs] = await Promise.all([
      Idea.find({ user_id: user._id, workspace_id: activeWorkspaceId })
        .sort({ sort_order: 1, createdAt: -1 })
        .lean(),
      IdeaGroup.find({}).sort({ sort_order: 1, createdAt: 1 }).lean(),
    ]);

    const groups = groupDocs.map((group) => {
      const groupId = group._id.toString();
      return {
        id: groupId,
        title: group.name,
        ideas: ideas
          .filter((idea) => idea.group_id.toString() === groupId)
          .map(serializeIdeaDoc),
      };
    });

    return NextResponse.json({ groups });
  } catch (err) {
    console.error("Error fetching ideas or groups:", err);
    return NextResponse.json(
      { error: "Failed to fetch ideas or groups" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const canManageIdeas = await hasWorkspacePermission(user, "ideas:manage");
    if (!canManageIdeas) {
      return NextResponse.json(
        { error: "Your role does not have permission to manage ideas." },
        { status: 403 }
      );
    }

    await ensureBaseSeedData();
    const { activeWorkspaceId } = await ensureActiveWorkspace(user);

    const { id, title, groupId, description, images, sortOrder } =
      await request.json();

    if (!title || !groupId || !mongoose.isValidObjectId(groupId)) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const payload = {
      user_id: user._id,
      organization_id: user.organizationId ?? null,
      workspace_id: activeWorkspaceId,
      group_id: new mongoose.Types.ObjectId(groupId),
      title: String(title).trim(),
      description: typeof description === "string" ? description : "",
      images: Array.isArray(images) ? images : [],
      sort_order: typeof sortOrder === "number" ? sortOrder : 0,
    };

    let ideaDoc;
    if (id && mongoose.isValidObjectId(id)) {
      ideaDoc = await Idea.findOneAndUpdate(
        { _id: id, user_id: user._id },
        { $set: payload },
        { new: true }
      ).lean();
      if (!ideaDoc) {
        return NextResponse.json({ error: "Idea not found" }, { status: 404 });
      }
    } else {
      const created = await Idea.create(payload);
      ideaDoc = created.toObject();
    }

    return NextResponse.json({ data: serializeIdeaDoc(ideaDoc) });
  } catch (err) {
    console.error("Error upserting idea:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
