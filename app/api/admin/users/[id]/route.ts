import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { USER_ROLES, isSuperAdminRole } from "@/lib/auth/constants";
import { normalizeAllowedChannels } from "@/lib/auth/permissions";
import { requireRole, serializeUser } from "@/lib/auth/session";
import { CustomRole, User } from "@/lib/models";
import { getEffectiveMaxWorkspaces } from "@/lib/workspaces";

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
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
          target.organizationId &&
          customRole.organizationId.toString() !==
            target.organizationId.toString()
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
