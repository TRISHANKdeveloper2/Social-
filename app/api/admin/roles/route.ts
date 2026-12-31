import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { USER_ROLES, isSuperAdminRole } from "@/lib/auth/constants";
import {
  WORKSPACE_PERMISSIONS,
  intersectChannelLists,
  normalizeAllowedChannels,
  normalizePermissions,
} from "@/lib/auth/permissions";
import { requireRole } from "@/lib/auth/session";
import { CustomRole, Organization, User, ChannelType } from "@/lib/models";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { slugify } from "@/lib/serializers";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireRole([
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
    ]);
    if (error) return error;

    await ensureBaseSeedData();

    const isSuper = isSuperAdminRole(user.role);
    const orgFilterParam = request.nextUrl.searchParams.get("organizationId");

    const query: Record<string, unknown> = {};
    if (isSuper) {
      if (orgFilterParam && mongoose.isValidObjectId(orgFilterParam)) {
        query.organizationId = new mongoose.Types.ObjectId(orgFilterParam);
      }
    } else {
      if (!user.organizationId) {
        return NextResponse.json({
          roles: [],
          permissionOptions: WORKSPACE_PERMISSIONS,
          orgAllowedChannels: null,
          availableChannels: [],
        });
      }
      query.organizationId = user.organizationId;
    }

    const [roles, orgDoc, allChannelTypes] = await Promise.all([
      CustomRole.find(query)
        .populate("organizationId", "name allowed_channels")
        .sort({ createdAt: -1 })
        .lean(),
      !isSuper && user.organizationId
        ? Organization.findById(user.organizationId)
            .select("allowed_channels")
            .lean()
        : Promise.resolve(null),
      ChannelType.find({ is_enabled: true })
        .select("type name color")
        .sort({ createdAt: 1 })
        .lean(),
    ]);

    const orgAllowed =
      orgDoc && Array.isArray(orgDoc.allowed_channels)
        ? orgDoc.allowed_channels.map((c) => c.toUpperCase())
        : null;

    const availableChannels = allChannelTypes
      .filter((ct) =>
        isSuper || orgAllowed === null
          ? true
          : orgAllowed.includes(ct.type.toUpperCase())
      )
      .map((ct) => ({
        type: ct.type,
        name: ct.name,
        color: ct.color,
      }));

    const roleIds = roles.map((r) => r._id);
    const counts =
      roleIds.length > 0
        ? await User.aggregate([
            { $match: { customRoleId: { $in: roleIds } } },
            { $group: { _id: "$customRoleId", count: { $sum: 1 } } },
          ])
        : [];
    const countMap = new Map(
      counts.map((c) => [c._id.toString(), c.count as number])
    );

    return NextResponse.json({
      permissionOptions: WORKSPACE_PERMISSIONS,
      orgAllowedChannels: orgAllowed,
      availableChannels,
      roles: roles.map((r) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const org = r.organizationId as any;
        const isPop = org && typeof org === "object" && "name" in org;
        return {
          id: r._id.toString(),
          organizationId: isPop
            ? org._id.toString()
            : r.organizationId.toString(),
          organizationName: isPop ? org.name : null,
          name: r.name,
          slug: r.slug,
          description: r.description || "",
          permissions: Array.isArray(r.permissions) ? r.permissions : [],
          allowed_channels: Array.isArray(r.allowed_channels)
            ? r.allowed_channels
            : null,
          memberCount: countMap.get(r._id.toString()) ?? 0,
          createdAt: new Date(r.createdAt).toISOString(),
        };
      }),
    });
  } catch (err) {
    console.error("Admin list roles error:", err);
    return NextResponse.json(
      { error: "Failed to load roles" },
      { status: 500 }
    );
  }
}

const createRoleSchema = z.object({
  name: z.string().trim().min(2, "Role name must be at least 2 characters").max(60),
  description: z.string().trim().max(200).optional(),
  permissions: z.array(z.string()).default([]),
  allowed_channels: z.array(z.string()).nullable().optional(),
  organizationId: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user: actor, error } = await requireRole([
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
    ]);
    if (error) return error;

    const body = await request.json();
    const parsed = createRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const isSuper = isSuperAdminRole(actor.role);
    let targetOrgId = actor.organizationId;

    if (isSuper && parsed.data.organizationId) {
      if (!mongoose.isValidObjectId(parsed.data.organizationId)) {
        return NextResponse.json(
          { error: "Invalid organization ID" },
          { status: 400 }
        );
      }
      targetOrgId = new mongoose.Types.ObjectId(parsed.data.organizationId);
    }

    if (!targetOrgId) {
      return NextResponse.json(
        { error: "An organization is required to create a role" },
        { status: 400 }
      );
    }

    const org = await Organization.findById(targetOrgId)
      .select("allowed_channels")
      .lean();
    if (!org) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 }
      );
    }

    const slug = slugify(parsed.data.name);
    const existing = await CustomRole.findOne({
      organizationId: targetOrgId,
      slug,
    }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "A role with this name already exists in this organization" },
        { status: 409 }
      );
    }

    const orgAllowed = Array.isArray(org.allowed_channels)
      ? org.allowed_channels.map((c) => c.toUpperCase())
      : null;
    const requestedChannels = normalizeAllowedChannels(
      parsed.data.allowed_channels
    );
    // Prevent tenant admins from granting platforms forbidden by Super Admin
    const effectiveChannels = isSuper
      ? requestedChannels
      : intersectChannelLists(orgAllowed, requestedChannels);

    const role = await CustomRole.create({
      organizationId: targetOrgId,
      name: parsed.data.name,
      slug,
      description: parsed.data.description || "",
      permissions: normalizePermissions(parsed.data.permissions),
      allowed_channels: effectiveChannels,
      createdBy: actor._id,
    });

    return NextResponse.json(
      {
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
          memberCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Admin create role error:", err);
    return NextResponse.json(
      { error: "Failed to create role" },
      { status: 500 }
    );
  }
}
