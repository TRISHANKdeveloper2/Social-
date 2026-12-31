import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { USER_ROLES, isSuperAdminRole } from "@/lib/auth/constants";
import {
  intersectChannelLists,
  normalizeAllowedChannels,
  normalizePermissions,
} from "@/lib/auth/permissions";
import { requireRole } from "@/lib/auth/session";
import { CustomRole, Organization, User } from "@/lib/models";
import { slugify } from "@/lib/serializers";

const patchRoleSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(200).optional(),
  permissions: z.array(z.string()).optional(),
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
      return NextResponse.json({ error: "Invalid role ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = patchRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const role = await CustomRole.findById(id);
    if (!role) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }

    const isSuper = isSuperAdminRole(actor.role);
    if (
      !isSuper &&
      (!actor.organizationId ||
        role.organizationId.toString() !== actor.organizationId.toString())
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (parsed.data.name) {
      const nextSlug = slugify(parsed.data.name);
      if (nextSlug !== role.slug) {
        const dup = await CustomRole.findOne({
          organizationId: role.organizationId,
          slug: nextSlug,
          _id: { $ne: role._id },
        }).lean();
        if (dup) {
          return NextResponse.json(
            { error: "Another role with this name already exists" },
            { status: 409 }
          );
        }
        role.slug = nextSlug;
      }
      role.name = parsed.data.name;
    }

    if (parsed.data.description !== undefined) {
      role.description = parsed.data.description;
    }

    if (parsed.data.permissions !== undefined) {
      role.permissions = normalizePermissions(parsed.data.permissions);
    }

    if (parsed.data.allowed_channels !== undefined) {
      const requested = normalizeAllowedChannels(parsed.data.allowed_channels);
      if (isSuper) {
        role.allowed_channels = requested;
      } else {
        const org = await Organization.findById(role.organizationId)
          .select("allowed_channels")
          .lean();
        const orgAllowed =
          org && Array.isArray(org.allowed_channels)
            ? org.allowed_channels.map((c) => c.toUpperCase())
            : null;
        role.allowed_channels = intersectChannelLists(orgAllowed, requested);
      }
    }

    await role.save();
    return NextResponse.json({
      role: {
        id: role._id.toString(),
        organizationId: role.organizationId.toString(),
        name: role.name,
        slug: role.slug,
        description: role.description,
        permissions: role.permissions,
        allowed_channels: Array.isArray(role.allowed_channels)
          ? role.allowed_channels
          : null,
      },
    });
  } catch (err) {
    console.error("Admin update role error:", err);
    return NextResponse.json(
      { error: "Failed to update role" },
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
      return NextResponse.json({ error: "Invalid role ID" }, { status: 400 });
    }

    const role = await CustomRole.findById(id);
    if (!role) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }

    const isSuper = isSuperAdminRole(actor.role);
    if (
      !isSuper &&
      (!actor.organizationId ||
        role.organizationId.toString() !== actor.organizationId.toString())
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await Promise.all([
      User.updateMany({ customRoleId: role._id }, { $set: { customRoleId: null } }),
      CustomRole.deleteOne({ _id: role._id }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Admin delete role error:", err);
    return NextResponse.json(
      { error: "Failed to delete role" },
      { status: 500 }
    );
  }
}
