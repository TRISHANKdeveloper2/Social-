import { NextResponse } from "next/server";
import { USER_ROLES, isSuperAdminRole } from "@/lib/auth/constants";
import { requireRole } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import {
  ChannelType,
  Idea,
  Organization,
  ScheduledPost,
  User,
  UserChannel,
} from "@/lib/models";

export async function GET() {
  try {
    const { user, error } = await requireRole([
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.ADMIN,
    ]);
    if (error) return error;

    await ensureBaseSeedData();

    const isSuper = isSuperAdminRole(user.role);
    const scopeFilter = isSuper
      ? {}
      : { organization_id: user.organizationId ?? null };
    const userScopeFilter = isSuper
      ? {}
      : { organizationId: user.organizationId ?? null };

    const [
      totalUsers,
      activeUsers,
      adminCount,
      totalOrganizations,
      connectedChannels,
      enabledChannelTypes,
      totalIdeas,
      totalPosts,
      queuedPosts,
      publishedPosts,
      failedPosts,
      draftPosts,
    ] = await Promise.all([
      User.countDocuments(userScopeFilter),
      User.countDocuments({ ...userScopeFilter, status: "active" }),
      User.countDocuments({
        ...userScopeFilter,
        role: { $in: ["admin", "super_admin"] },
      }),
      isSuper ? Organization.countDocuments({}) : Promise.resolve(user.organizationId ? 1 : 0),
      UserChannel.countDocuments({ ...scopeFilter, is_connected: true }),
      ChannelType.countDocuments({ is_enabled: true }),
      Idea.countDocuments(scopeFilter),
      ScheduledPost.countDocuments(scopeFilter),
      ScheduledPost.countDocuments({ ...scopeFilter, status: "queue" }),
      ScheduledPost.countDocuments({ ...scopeFilter, status: "published" }),
      ScheduledPost.countDocuments({ ...scopeFilter, status: "failed" }),
      ScheduledPost.countDocuments({ ...scopeFilter, status: "draft" }),
    ]);

    return NextResponse.json({
      scope: isSuper ? "global" : "organization",
      stats: {
        totalUsers,
        activeUsers,
        adminCount,
        totalOrganizations,
        connectedChannels,
        enabledChannelTypes,
        totalIdeas,
        totalPosts,
        postsByStatus: {
          queue: queuedPosts,
          published: publishedPosts,
          failed: failedPosts,
          draft: draftPosts,
        },
      },
    });
  } catch (err) {
    console.error("Admin overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin overview" },
      { status: 500 }
    );
  }
}
