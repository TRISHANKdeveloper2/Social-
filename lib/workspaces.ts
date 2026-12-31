import mongoose from "mongoose";
import { USER_ROLES } from "@/lib/auth/constants";
import {
  Idea,
  ScheduledPost,
  User,
  UserChannel,
  Workspace,
  type IUser,
  type IWorkspace,
} from "@/lib/models";

export function getEffectiveMaxWorkspaces(
  user: Pick<IUser, "role" | "maxWorkspaces">
): number {
  if (typeof user.maxWorkspaces === "number") {
    return user.maxWorkspaces;
  }
  return user.role === USER_ROLES.SUPER_ADMIN ? -1 : 1;
}

export function serializeWorkspace(ws: IWorkspace | {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  isDefault?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}) {
  return {
    id: ws._id.toString(),
    name: ws.name,
    slug: ws.slug,
    description: ws.description || "",
    isDefault: Boolean(ws.isDefault),
    createdAt: ws.createdAt ? new Date(ws.createdAt).toISOString() : null,
    updatedAt: ws.updatedAt ? new Date(ws.updatedAt).toISOString() : null,
  };
}

/**
 * Ensures the user has at least one personal Workspace (default),
 * migrates any legacy workspace_id-less docs into it once,
 * and returns the user's active Workspace ID and list.
 */
export async function ensureActiveWorkspace(user: IUser) {
  let workspaces = await Workspace.find({ ownerId: user._id })
    .sort({ isDefault: -1, createdAt: 1 })
    .lean();

  if (workspaces.length === 0) {
    const defaultWs = await Workspace.create({
      ownerId: user._id,
      organizationId: user.organizationId ?? null,
      name: "Default Workspace",
      slug: "default",
      description: "Your primary personal workspace",
      isDefault: true,
    });

    const missingWsFilter = {
      user_id: user._id,
      $or: [{ workspace_id: null }, { workspace_id: { $exists: false } }],
    };

    await Promise.all([
      UserChannel.updateMany(missingWsFilter, {
        $set: { workspace_id: defaultWs._id },
      }),
      Idea.updateMany(missingWsFilter, {
        $set: { workspace_id: defaultWs._id },
      }),
      ScheduledPost.updateMany(missingWsFilter, {
        $set: { workspace_id: defaultWs._id },
      }),
      User.updateOne(
        { _id: user._id },
        { $set: { activeWorkspaceId: defaultWs._id } }
      ),
    ]);

    user.activeWorkspaceId = defaultWs._id;
    workspaces = [defaultWs.toObject()];
  }

  let activeWorkspace = workspaces.find(
    (ws) =>
      user.activeWorkspaceId &&
      ws._id.toString() === user.activeWorkspaceId.toString()
  );

  if (!activeWorkspace) {
    activeWorkspace = workspaces[0];
    await User.updateOne(
      { _id: user._id },
      { $set: { activeWorkspaceId: activeWorkspace._id } }
    );
    user.activeWorkspaceId = activeWorkspace._id;
  }

  const maxWorkspaces = getEffectiveMaxWorkspaces(user);
  const canCreate = maxWorkspaces === -1 || workspaces.length < maxWorkspaces;

  return {
    activeWorkspace,
    activeWorkspaceId: activeWorkspace._id,
    workspaces,
    maxWorkspaces,
    canCreate,
  };
}
