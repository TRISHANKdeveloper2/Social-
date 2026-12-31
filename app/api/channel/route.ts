import { NextRequest, NextResponse } from "next/server";
import { ChannelTypeEnum } from "@/constants/channels";
import { getEffectiveAllowedChannels } from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { ChannelType, UserChannel } from "@/lib/models";
import {
  getAppBaseUrl,
  resolveChannelOAuthFromDoc,
} from "@/lib/social-oauth/config";

import { ensureActiveWorkspace } from "@/lib/workspaces";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    await ensureBaseSeedData();
    const { activeWorkspaceId } = await ensureActiveWorkspace(user);

    const filter = request.nextUrl.searchParams.get("filter");

    const [allChannelTypes, userChannels, appUrl, allowedChannels] =
      await Promise.all([
        ChannelType.find({ is_enabled: true })
          .select(
            "+oauth_client_id +oauth_client_secret oauth_auth_url oauth_token_url oauth_profile_url oauth_scopes type name color character_limit"
          )
          .sort({ createdAt: 1 })
          .lean(),
        UserChannel.find({
          user_id: user._id,
          workspace_id: activeWorkspaceId,
        }).lean(),
        getAppBaseUrl(request.url),
        getEffectiveAllowedChannels(user),
      ]);

    const channelTypes =
      allowedChannels === null
        ? allChannelTypes
        : allChannelTypes.filter((ct) =>
            allowedChannels.includes(ct.type.toUpperCase())
          );

    const userChannelMap = new Map(
      userChannels.map((channel) => [channel.channel_type_id.toString(), channel])
    );

    let channels = channelTypes.map((ct) => {
      const ctId = ct._id.toString();
      const userChannel = userChannelMap.get(ctId);
      const typeEnum = ct.type as ChannelTypeEnum;
      const resolved = resolveChannelOAuthFromDoc(typeEnum, ct);
      return {
        id: ctId,
        type: ct.type,
        name: ct.name,
        color: ct.color,
        character_limit: ct.character_limit,
        user_channel_id: userChannel ? userChannel._id.toString() : null,
        account_type: userChannel?.account_type ?? "personal",
        account_name: userChannel?.account_name ?? null,
        handle: userChannel?.handle ?? null,
        profile_image: userChannel?.profile_image ?? null,
        profile_url: userChannel?.profile_url ?? null,
        connected: userChannel?.is_connected ?? false,
        is_demo: Boolean(userChannel?.is_demo),
        oauth_configured: resolved.configured,
        config_source: resolved.configSource,
        missing_keys: resolved.missingKeys,
        auth_method:
          typeEnum === ChannelTypeEnum.BLUESKY ? "app_password" : "oauth",
      };
    });

    const totalChannels = channelTypes.length;
    const connectedCount = channels.filter((channel) => channel.connected).length;

    if (filter === "connected") {
      channels = channels.filter((channel) => channel.connected);
    } else if (filter === "unconnected") {
      channels = channels.filter((channel) => !channel.connected);
    }

    return NextResponse.json({
      channels,
      totalChannels,
      connectedCount,
      callbackUrl: `${appUrl}/api/channel/callback`,
    });
  } catch (err) {
    console.error("Error fetching channels:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
