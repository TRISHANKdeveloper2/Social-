import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import {
  PLAN_CONFIG,
  PLAN_TYPES,
  USER_ROLES,
  USER_STATUS,
  isSuperAdminRole,
} from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { normalizeAllowedChannels } from "@/lib/auth/permissions";
import { requireRole, serializeUser } from "@/lib/auth/session";
import { CustomRole, Organization, User, Workspace } from "@/lib/models";
import { slugify } from "@/lib/serializers";
import { getEffectiveMaxWorkspaces } from "@/lib/workspaces";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireRole([
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
    ]);
    if (error) return error;

    const isSuper = isSuperAdminRole(user.role);
    const search = request.nextUrl.searchParams.get("search")?.trim();
    const roleFilter = request.nextUrl.searchParams.get("role");
    const statusFilter = request.nextUrl.searchParams.get("status");

    const query: Record<string, unknown> = isSuper
      ? {}
      : { organizationId: user.organizationId ?? null };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }
    if (roleFilter && ["super_admin", "admin", "user"].includes(roleFilter)) {
      query.role = roleFilter;
    }
    if (statusFilter && ["active", "suspended"].includes(statusFilter)) {
      query.status = statusFilter;
    }

    const users = await User.find(query)
      .populate("organizationId", "name slug plan status allowed_channels")
      .populate("customRoleId", "name slug permissions allowed_channels")
      .sort({ createdAt: -1 })
      .lean();

    const userIds = users.map((u) => u._id);
    const wsCounts =
      userIds.length > 0
        ? await Workspace.aggregate([
            { $match: { ownerId: { $in: userIds } } },
            { $group: { _id: "$ownerId", count: { $sum: 1 } } },
          ])
        : [];
    const wsCountMap = new Map(
      wsCounts.map((w) => [w._id.toString(), w.count as number])
    );

    return NextResponse.json({
      users: users.map((u) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const org = u.organizationId as any;
        const isPopulated = org && typeof org === "object" && "name" in org;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const customRole = u.customRoleId as any;
        const hasPopulatedRole =
          customRole && typeof customRole === "object" && "name" in customRole;

        return {
          id: u._id.toString(),
          name: u.name,
          email: u.email,
          role: u.role,
          plan: u.plan,
          status: u.status,
          avatarUrl: u.avatarUrl ?? null,
          organizationId: isPopulated
            ? org._id.toString()
            : u.organizationId
            ? u.organizationId.toString()
            : null,
          organizationName: isPopulated ? org.name : null,
          organization_allowed_channels:
            isPopulated && Array.isArray(org.allowed_channels)
              ? org.allowed_channels
              : null,
          customRoleId: hasPopulatedRole
            ? customRole._id.toString()
            : u.customRoleId
            ? u.customRoleId.toString()
            : null,
          customRoleName: hasPopulatedRole ? customRole.name : null,
          custom_role_allowed_channels:
            hasPopulatedRole && Array.isArray(customRole.allowed_channels)
              ? customRole.allowed_channels
              : null,
          maxWorkspaces: getEffectiveMaxWorkspaces(u),
          workspaceCount: wsCountMap.get(u._id.toString()) ?? 0,
          allowed_channels: Array.isArray(u.allowed_channels)
            ? u.allowed_channels
            : null,
          lastLoginAt: u.lastLoginAt
            ? new Date(u.lastLoginAt).toISOString()
            : null,
          createdAt: new Date(u.createdAt).toISOString(),
        };
      }),
    });
  } catch (err) {
    console.error("Admin list users error:", err);
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 }
    );
  }
}

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6).max(128),
  role: z.enum(["super_admin", "admin", "user"]).optional(),
  plan: z.enum(["free", "pro", "premium"]).optional(),
  organizationId: z.string().optional().nullable(),
  customRoleId: z.string().optional().nullable(),
  maxWorkspaces: z.number().int().min(-1).max(1000).optional(),
  allowed_channels: z.array(z.string()).nullable().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user: actor, error } = await requireRole([
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
    ]);
    if (error) return error;

    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const isSuper = isSuperAdminRole(actor.role);
    const { name, email, password } = parsed.data;
    const role = isSuper ? parsed.data.role || USER_ROLES.USER : USER_ROLES.USER;
    const plan = isSuper ? parsed.data.plan || PLAN_TYPES.FREE : actor.plan;
    const allowedChannels = isSuper
      ? normalizeAllowedChannels(parsed.data.allowed_channels)
      : null;
    const maxWorkspaces =
      typeof parsed.data.maxWorkspaces === "number"
        ? parsed.data.maxWorkspaces
        : role === USER_ROLES.SUPER_ADMIN
        ? -1
        : 1;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "Email is already registered" },
        { status: 409 }
      );
    }

    let targetOrgId: mongoose.Types.ObjectId | null =
      actor.organizationId ?? null;
    if (isSuper) {
      if (
        parsed.data.organizationId &&
        mongoose.isValidObjectId(parsed.data.organizationId)
      ) {
        targetOrgId = new mongoose.Types.ObjectId(parsed.data.organizationId);
      } else {
        targetOrgId = null;
      }
    }

    let validCustomRoleId: mongoose.Types.ObjectId | null = null;
    if (
      parsed.data.customRoleId &&
      mongoose.isValidObjectId(parsed.data.customRoleId)
    ) {
      const customRole = await CustomRole.findById(parsed.data.customRoleId)
        .select("_id organizationId")
        .lean();
      if (!customRole) {
        return NextResponse.json(
          { error: "Selected custom role not found" },
          { status: 404 }
        );
      }
      if (
        !isSuper &&
        (!actor.organizationId ||
          customRole.organizationId.toString() !==
            actor.organizationId.toString())
      ) {
        return NextResponse.json(
          { error: "Cannot assign a role from another organization" },
          { status: 403 }
        );
      }
      validCustomRoleId = customRole._id;
      if (!targetOrgId) {
        targetOrgId = customRole.organizationId;
      }
    }

    const passwordHash = await hashPassword(password);
    const newUser = await User.create({
      name,
      email,
      passwordHash,
      role,
      plan,
      status: USER_STATUS.ACTIVE,
      organizationId: targetOrgId,
      customRoleId: validCustomRoleId,
      maxWorkspaces,
      allowed_channels: allowedChannels,
    });

    if (!newUser.organizationId) {
      const limits = PLAN_CONFIG[newUser.plan];
      const org = await Organization.create({
        name: `${newUser.name}'s Workspace`,
        slug: `${slugify(newUser.name)}-${newUser._id.toString().slice(-6)}`,
        ownerId: newUser._id,
        plan: newUser.plan,
        status: USER_STATUS.ACTIVE,
        maxUsers: limits.maxUsers,
        maxChannels: limits.maxChannels,
        maxScheduledPosts: limits.maxScheduledPosts,
        allowed_channels: allowedChannels,
      });
      newUser.organizationId = org._id;
    }

    // Create default personal workspace for the new user
    const defaultWs = await Workspace.create({
      ownerId: newUser._id,
      organizationId: newUser.organizationId ?? null,
      name: "Default Workspace",
      slug: "default",
      description: "Your primary personal workspace",
      isDefault: true,
    });
    newUser.activeWorkspaceId = defaultWs._id;
    await newUser.save();

    return NextResponse.json(
      {
        user: {
          ...serializeUser(newUser),
          customRoleId: newUser.customRoleId
            ? newUser.customRoleId.toString()
            : null,
          maxWorkspaces: getEffectiveMaxWorkspaces(newUser),
          workspaceCount: 1,
          allowed_channels: Array.isArray(newUser.allowed_channels)
            ? newUser.allowed_channels
            : null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Admin create user error:", err);
    return NextResponse.json(
      { error: "Failed to create user" },
      { status: 500 }
    );
  }
}
