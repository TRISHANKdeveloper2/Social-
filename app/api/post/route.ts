import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { POST_STATUS } from "@/constants/post";
import { canUseAIFeatures, PLAN_CONFIG } from "@/lib/auth/constants";
import {
  getEffectiveAllowedChannels,
  hasWorkspacePermission,
} from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { ScheduledPost, UserChannel } from "@/lib/models";
import { serializePostDoc } from "@/lib/serializers";
import { validateExternalMediaUrl } from "@/lib/media-url";
import { ensureActiveWorkspace } from "@/lib/workspaces";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { activeWorkspaceId } = await ensureActiveWorkspace(user);

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const channelIds = searchParams
      .getAll("channelIds")
      .flatMap((channel) => channel.split(","))
      .filter((id) => mongoose.isValidObjectId(id));
    const groupByDate = searchParams.get("group_by_date") === "true";

    const filter: Record<string, unknown> = {
      user_id: user._id,
      workspace_id: activeWorkspaceId,
    };
    if (status) filter.status = status;
    if (channelIds.length > 0) {
      filter.user_channel_id = {
        $in: channelIds.map((id) => new mongoose.Types.ObjectId(id)),
      };
    }

    const postDocs = await ScheduledPost.find(filter)
      .populate({
        path: "user_channel_id",
        select:
          "handle profile_image profile_url channel_type_id provider_account_id",
        populate: {
          path: "channel_type_id",
          select: "type name color character_limit",
        },
      })
      .sort({ scheduled_at: -1 })
      .lean();

    const posts = postDocs.map(serializePostDoc);

    if (!groupByDate) {
      return NextResponse.json({ posts });
    }

    const groupMap = new Map<string, { label: string; posts: typeof posts }>();
    posts.forEach((post) => {
      const date = new Date(post.scheduled_at);
      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

      if (!groupMap.has(key)) {
        groupMap.set(key, { label: formatDayLabel(date), posts: [] });
      }
      groupMap.get(key)!.posts.push(post);
    });

    const groupPosts = Array.from(groupMap.entries()).map(([key, value]) => ({
      key,
      ...value,
    }));

    return NextResponse.json({ groupPosts });
  } catch (err) {
    console.error("Error getting posts:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const canCreatePost = await hasWorkspacePermission(user, "posts:create");
    if (!canCreatePost) {
      return NextResponse.json(
        { error: "Your role does not have permission to create or schedule posts." },
        { status: 403 }
      );
    }

    const { posts, scheduledAt, status } = await request.json();

    if (status !== undefined && status !== POST_STATUS.DRAFT) {
      return NextResponse.json(
        { error: "Only draft status is allowed" },
        { status: 400 }
      );
    }

    if (!Array.isArray(posts) || posts.length === 0) {
      return NextResponse.json(
        { error: "Posts array is required and cannot be empty" },
        { status: 400 }
      );
    }

    let normalizedPosts: Array<{
      channelTypeId: string;
      content: string;
      images: unknown[];
      video_url: string | null;
    }>;
    try {
      normalizedPosts = posts
        .filter((post) => !!post)
        .map((post) => ({
          channelTypeId: String(post.channelTypeId || ""),
          content: String(post.content || "").trim(),
          images: Array.isArray(post.images) ? post.images : [],
          video_url: validateExternalMediaUrl(
            post.video_url ?? post.videoUrl ?? null
          ),
        }));
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error ? err.message : "Invalid video URL provided",
        },
        { status: 400 }
      );
    }

    if (normalizedPosts.length === 0) {
      return NextResponse.json(
        { error: "No valid posts provided" },
        { status: 400 }
      );
    }

    const isPaidPlan = canUseAIFeatures(user.plan, user.role);
    if (!isPaidPlan) {
      const limit = PLAN_CONFIG[user.plan]?.maxScheduledPosts ?? 4;
      if (limit >= 0) {
        const count = await ScheduledPost.countDocuments({ user_id: user._id });
        if (count >= limit) {
          return NextResponse.json(
            { error: "You have reached your post limit, upgrade" },
            { status: 403 }
          );
        }
      }
    }

    const invalidPost = normalizedPosts.find((post) => !post.content);
    if (invalidPost) {
      return NextResponse.json(
        { error: "Post content is required" },
        { status: 400 }
      );
    }

    const channelTypeIds = [
      ...new Set(normalizedPosts.map((post) => post.channelTypeId)),
    ];
    if (channelTypeIds.some((id) => !mongoose.isValidObjectId(id))) {
      return NextResponse.json(
        { error: "Invalid channel type ID" },
        { status: 400 }
      );
    }

    const { activeWorkspaceId } = await ensureActiveWorkspace(user);

    const [userChannels, allowedChannels] = await Promise.all([
      UserChannel.find({
        user_id: user._id,
        workspace_id: activeWorkspaceId,
        is_active: true,
        is_connected: true,
        channel_type_id: {
          $in: channelTypeIds.map((id) => new mongoose.Types.ObjectId(id)),
        },
      })
        .select("_id channel_type_id")
        .populate("channel_type_id", "type name")
        .lean(),
      getEffectiveAllowedChannels(user),
    ]);

    if (userChannels.length === 0) {
      return NextResponse.json(
        { error: "No active channels found" },
        { status: 404 }
      );
    }

    if (allowedChannels !== null) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const blocked = userChannels.find((uc: any) => {
        const ctType = uc.channel_type_id?.type?.toUpperCase();
        return ctType && !allowedChannels.includes(ctType);
      });
      if (blocked) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const name = (blocked.channel_type_id as any)?.name || "this channel";
        return NextResponse.json(
          {
            error: `Access to ${name} is not enabled for your account. Contact Super Admin.`,
          },
          { status: 403 }
        );
      }
    }

    const connectedChannels = new Map(
      userChannels.map((uc) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ct = uc.channel_type_id as any;
        const ctId = ct?._id ? ct._id.toString() : String(ct);
        return [ctId, uc._id];
      })
    );

    const missingChannel = channelTypeIds.find(
      (channelTypeId) => !connectedChannels.has(channelTypeId)
    );
    if (missingChannel) {
      return NextResponse.json(
        { error: "No active channel found for channel type" },
        { status: 404 }
      );
    }

    if (!scheduledAt) {
      return NextResponse.json(
        { error: "Scheduled at is required" },
        { status: 400 }
      );
    }

    const channelTypeById = new Map(
      userChannels.map((uc) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ct = uc.channel_type_id as any;
        const ctId = ct?._id ? ct._id.toString() : String(ct);
        return [ctId, String(ct?.type || "").toUpperCase()];
      })
    );

    const postStatus =
      status === POST_STATUS.DRAFT ? POST_STATUS.DRAFT : POST_STATUS.QUEUE;

    if (postStatus === POST_STATUS.QUEUE) {
      const missingYoutubeVideo = normalizedPosts.find(
        (post) =>
          channelTypeById.get(post.channelTypeId) === "YOUTUBE" &&
          !post.video_url
      );
      if (missingYoutubeVideo) {
        return NextResponse.json(
          {
            error:
              "YouTube Shorts requires a Video URL (direct .mp4/.mov or public Google Drive link). Text-only YouTube Community Posts API is still in limited pilot.",
          },
          { status: 400 }
        );
      }
    }

    const payload = normalizedPosts.map((post) => ({
      user_id: user._id,
      organization_id: user.organizationId ?? null,
      workspace_id: activeWorkspaceId,
      user_channel_id: connectedChannels.get(post.channelTypeId)!,
      content: post.content,
      images: post.images,
      video_url: post.video_url,
      scheduled_at: new Date(scheduledAt),
      status: postStatus,
    }));

    const created = await ScheduledPost.insertMany(payload);
    return NextResponse.json(
      { posts: created.map((doc) => serializePostDoc(doc.toObject())) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error creating post:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

function formatDayLabel(date: Date) {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.toDateString() === today.toDateString()) {
    return "Today";
  }
  if (date.toDateString() === tomorrow.toDateString()) {
    return "Tomorrow";
  }
  return date.toLocaleDateString();
}