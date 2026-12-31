import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { USER_ROLES, isSuperAdminRole } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { normalizeAllowedChannels } from "@/lib/auth/permissions";
import { requireRole, serializeUser } from "@/lib/auth/session";
import {
  CustomRole,
  ScheduledPost,
  User,
  UserChannel,
  Workspace,
} from "@/lib/models";
import { getEffectiveMaxWorkspaces } from "@/lib/workspaces";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor, error } = await requireRole([
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
    ]);
    if (error) return error;

    const { id } = await params;
    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    const target = await User.findById(id)
      .populate("organizationId", "name slug plan status allowed_channels")
      .populate("customRoleId", "name slug permissions allowed_channels")
      .lean();

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isSuper = isSuperAdminRole(actor.role);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const org = target.organizationId as any;
    const isPopulatedOrg = org && typeof org === "object" && "name" in org;
    const targetOrgId = isPopulatedOrg
      ? org._id.toString()
      : target.organizationId
      ? target.organizationId.toString()
      : null;

    if (!isSuper) {
      if (
        !actor.organizationId ||
        targetOrgId !== actor.organizationId.toString()
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const customRole = target.customRoleId as any;
    const isPopulatedRole =
      customRole && typeof customRole === "object" && "name" in customRole;

    const [workspaces, postsCount, connectedChannelsCount] = await Promise.all([
      Workspace.find({ ownerId: target._id })
        .select("_id name slug description isDefault createdAt")
        .sort({ isDefault: -1, createdAt: 1 })
        .lean(),
      ScheduledPost.countDocuments({ user_id: target._id }),
      UserChannel.countDocuments({ user_id: target._id }),
    ]);

    return NextResponse.json({
      user: {
        id: target._id.toString(),
        name: target.name,
        email: target.email,
        role: target.role,
        plan: target.plan,
        status: target.status,
        avatarUrl: target.avatarUrl ?? null,
        organizationId: targetOrgId,
        organizationName: isPopulatedOrg ? org.name : null,
        organization_allowed_channels:
          isPopulatedOrg && Array.isArray(org.allowed_channels)
            ? org.allowed_channels
            : null,
        customRoleId: isPopulatedRole
          ? customRole._id.toString()
          : target.customRoleId
          ? target.customRoleId.toString()
          : null,
        customRoleName: isPopulatedRole ? customRole.name : null,
        maxWorkspaces: getEffectiveMaxWorkspaces(target),
        allowed_channels: Array.isArray(target.allowed_channels)
          ? target.allowed_channels
          : null,
        lastLoginAt: target.lastLoginAt
          ? new Date(target.lastLoginAt).toISOString()
          : null,
        createdAt: new Date(target.createdAt).toISOString(),
      },
      stats: {
        workspaceCount: workspaces.length,
        postsCount,
        connectedChannelsCount,
      },
      workspaces: workspaces.map((ws) => ({
        id: ws._id.toString(),
        name: ws.name,
        slug: ws.slug,
        description: ws.description || "",
        isDefault: Boolean(ws.isDefault),
        createdAt: ws.createdAt ? new Date(ws.createdAt).toISOString() : null,
      })),
    });
  } catch (err) {
    console.error("Admin get user error:", err);
    return NextResponse.json(
      { error: "Failed to load user" },
      { status: 500 }
    );
  }
}

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  password: z.string().min(6).max(128).optional(),
  role: z.enum(["super_admin", "admin", "user"]).optional(),
  plan: z.enum(["free", "pro", "premium"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  organizationId: z.string().nullable().optional(),
  customRoleId: z.string().nullable().optional(),
  maxWorkspaces: z.number().int().min(-1).max(1000).optional(),
  allowed_channels: z.array(z.string()).nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor, error } = await requireRole([
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
    ]);
    if (error) return error;

    const { id } = await params;
    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const target = await User.findById(id);
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isSuper = isSuperAdminRole(actor.role);
    const isSelf = actor._id.toString() === target._id.toString();

    if (!isSuper) {
      if (
        !actor.organizationId ||
        target.organizationId?.toString() !== actor.organizationId.toString()
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (target.role !== USER_ROLES.USER) {
        return NextResponse.json(
          { error: "Admins can only manage standard users in their workspace" },
          { status: 403 }
        );
      }
      if (
        parsed.data.role ||
        parsed.data.plan ||
        parsed.data.organizationId !== undefined ||
        parsed.data.allowed_channels !== undefined
      ) {
        return NextResponse.json(
          {
            error:
              "Only Super Admins can change system role, plan, organization, or direct channel overrides",
          },
          { status: 403 }
        );
      }
    }

    if (isSelf && parsed.data.status === "suspended") {
      return NextResponse.json(
        { error: "You cannot suspend your own account" },
        { status: 400 }
      );
    }

    if (isSelf && parsed.data.role && parsed.data.role !== actor.role) {
      return NextResponse.json(
        { error: "You cannot change your own role" },
        { status: 400 }
      );
    }

    if (parsed.data.email && parsed.data.email !== target.email) {
      const existingEmail = await User.findOne({
        email: parsed.data.email,
        _id: { $ne: target._id },
      })
        .select("_id")
        .lean();
      if (existingEmail) {
        return NextResponse.json(
          { error: "That email address is already in use" },
          { status: 409 }
        );
      }
      target.email = parsed.data.email;
    }

    if (parsed.data.password) {
      target.passwordHash = await hashPassword(parsed.data.password);
    }

    const effectiveOrgId =
      isSuper && parsed.data.organizationId !== undefined
        ? parsed.data.organizationId &&
          mongoose.isValidObjectId(parsed.data.organizationId)
          ? parsed.data.organizationId
          : null
        : target.organizationId?.toString() ?? null;

    if (parsed.data.customRoleId !== undefined) {
      if (!parsed.data.customRoleId) {
        target.customRoleId = null;
      } else {
        if (!mongoose.isValidObjectId(parsed.data.customRoleId)) {
          return NextResponse.json(
            { error: "Invalid customRoleId" },
            { status: 400 }
          );
        }
        const customRole = await CustomRole.findById(parsed.data.customRoleId)
          .select("_id organizationId")
          .lean();
        if (!customRole) {
          return NextResponse.json(
            { error: "Custom role not found" },
            { status: 404 }
          );
        }
        if (
          effectiveOrgId &&
          customRole.organizationId.toString() !== effectiveOrgId
        ) {
          return NextResponse.json(
            { error: "Role does not belong to this user's organization" },
            { status: 400 }
          );
        }
        target.customRoleId = customRole._id;
      }
    }

    if (parsed.data.name) target.name = parsed.data.name;
    if (parsed.data.status) target.status = parsed.data.status;
    if (typeof parsed.data.maxWorkspaces === "number") {
      target.maxWorkspaces = parsed.data.maxWorkspaces;
    }
    if (isSuper) {
      if (parsed.data.role) target.role = parsed.data.role;
      if (parsed.data.plan) target.plan = parsed.data.plan;
      if (parsed.data.organizationId !== undefined) {
        target.organizationId =
          parsed.data.organizationId &&
          mongoose.isValidObjectId(parsed.data.organizationId)
            ? new mongoose.Types.ObjectId(parsed.data.organizationId)
            : null;
      }
      if (parsed.data.allowed_channels !== undefined) {
        target.allowed_channels = normalizeAllowedChannels(
          parsed.data.allowed_channels
        );
      }
    }

    await target.save();
    return NextResponse.json({
      user: {
        ...serializeUser(target),
        customRoleId: target.customRoleId
          ? target.customRoleId.toString()
          : null,
        maxWorkspaces: getEffectiveMaxWorkspaces(target),
        allowed_channels: Array.isArray(target.allowed_channels)
          ? target.allowed_channels
          : null,
      },
    });
  } catch (err) {
    console.error("Admin update user error:", err);
    return NextResponse.json(
      { error: "Failed to update user" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor, error } = await requireRole([
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
    ]);
    if (error) return error;

    const { id } = await params;
    if (!id || !mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    if (actor._id.toString() === id) {
      return NextResponse.json(
        { error: "You cannot delete your own account" },
        { status: 400 }
      );
    }

    const target = await User.findById(id);
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!isSuperAdminRole(actor.role)) {
      if (
        !actor.organizationId ||
        target.organizationId?.toString() !== actor.organizationId.toString() ||
        target.role !== USER_ROLES.USER
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    await User.deleteOne({ _id: target._id });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Admin delete user error:", err);
    return NextResponse.json(
      { error: "Failed to delete user" },
      { status: 500 }
    );
  }
}
