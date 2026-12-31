import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { PLAN_CONFIG, USER_ROLES, USER_STATUS } from "@/lib/auth/constants";
import { normalizeAllowedChannels } from "@/lib/auth/permissions";
import { requireRole } from "@/lib/auth/session";
import { Organization, User } from "@/lib/models";
import { slugify } from "@/lib/serializers";

export async function GET() {
  try {
    const { error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    const orgs = await Organization.find({})
      .populate("ownerId", "name email")
      .sort({ createdAt: -1 })
      .lean();

    const memberCounts = await User.aggregate([
      { $match: { organizationId: { $ne: null } } },
      { $group: { _id: "$organizationId", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(
      memberCounts.map((m) => [m._id.toString(), m.count as number])
    );

    return NextResponse.json({
      organizations: orgs.map((org) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const owner = org.ownerId as any;
        const isPopulated = owner && typeof owner === "object" && "email" in owner;
        return {
          id: org._id.toString(),
          name: org.name,
          slug: org.slug,
          plan: org.plan,
          status: org.status,
          maxUsers: org.maxUsers,
          maxChannels: org.maxChannels,
          maxScheduledPosts: org.maxScheduledPosts,
          allowed_channels: Array.isArray(org.allowed_channels)
            ? org.allowed_channels
            : null,
          memberCount: countMap.get(org._id.toString()) ?? 0,
          ownerName: isPopulated ? owner.name : null,
          ownerEmail: isPopulated ? owner.email : null,
          createdAt: new Date(org.createdAt).toISOString(),
        };
      }),
    });
  } catch (err) {
    console.error("Admin list orgs error:", err);
    return NextResponse.json(
      { error: "Failed to fetch organizations" },
      { status: 500 }
    );
  }
}

const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().toLowerCase().email().optional(),
  plan: z.enum(["free", "pro", "premium"]).default("free"),
  allowed_channels: z.array(z.string()).nullable().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { user: actor, error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    const body = await request.json();
    const parsed = createOrgSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    let ownerId = actor._id;
    if (parsed.data.ownerEmail) {
      const ownerUser = await User.findOne({ email: parsed.data.ownerEmail });
      if (!ownerUser) {
        return NextResponse.json(
          { error: "Owner user not found with that email" },
          { status: 404 }
        );
      }
      ownerId = ownerUser._id;
    }

    const limits = PLAN_CONFIG[parsed.data.plan];
    const allowedChannels = normalizeAllowedChannels(
      parsed.data.allowed_channels
    );

    const org = await Organization.create({
      name: parsed.data.name,
      slug: `${slugify(parsed.data.name)}-${Date.now().toString(36).slice(-4)}`,
      ownerId,
      plan: parsed.data.plan,
      status: USER_STATUS.ACTIVE,
      maxUsers: limits.maxUsers,
      maxChannels: limits.maxChannels,
      maxScheduledPosts: limits.maxScheduledPosts,
      allowed_channels: allowedChannels,
    });

    return NextResponse.json(
      {
        organization: {
          id: org._id.toString(),
          name: org.name,
          slug: org.slug,
          plan: org.plan,
          status: org.status,
          maxUsers: org.maxUsers,
          maxChannels: org.maxChannels,
          maxScheduledPosts: org.maxScheduledPosts,
          allowed_channels: Array.isArray(org.allowed_channels)
            ? org.allowed_channels
            : null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Admin create org error:", err);
    return NextResponse.json(
      { error: "Failed to create organization" },
      { status: 500 }
    );
  }
}

const patchOrgSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2).max(120).optional(),
  plan: z.enum(["free", "pro", "premium"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  allowed_channels: z.array(z.string()).nullable().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const { error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    const body = await request.json();
    const parsed = patchOrgSchema.safeParse(body);
    if (!parsed.success || !mongoose.isValidObjectId(parsed.data.id)) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const org = await Organization.findById(parsed.data.id);
    if (!org) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 }
      );
    }

    if (parsed.data.name) org.name = parsed.data.name;
    if (parsed.data.status) org.status = parsed.data.status;
    if (parsed.data.plan) {
      org.plan = parsed.data.plan;
      const limits = PLAN_CONFIG[parsed.data.plan];
      org.maxUsers = limits.maxUsers;
      org.maxChannels = limits.maxChannels;
      org.maxScheduledPosts = limits.maxScheduledPosts;
    }
    if (parsed.data.allowed_channels !== undefined) {
      org.allowed_channels = normalizeAllowedChannels(
        parsed.data.allowed_channels
      );
    }

    await org.save();
    return NextResponse.json({
      organization: {
        id: org._id.toString(),
        name: org.name,
        slug: org.slug,
        plan: org.plan,
        status: org.status,
        allowed_channels: Array.isArray(org.allowed_channels)
          ? org.allowed_channels
          : null,
      },
    });
  } catch (err) {
    console.error("Admin update org error:", err);
    return NextResponse.json(
      { error: "Failed to update organization" },
      { status: 500 }
    );
  }
}
