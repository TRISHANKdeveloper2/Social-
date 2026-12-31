import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { ChannelType, UserChannel } from "@/lib/models";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    await ensureBaseSeedData();

    const filter = request.nextUrl.searchParams.get("filter");

    const [channelTypes, userChannels] = await Promise.all([
      ChannelType.find({ is_enabled: true }).sort({ createdAt: 1 }).lean(),
      UserChannel.find({ user_id: user._id }).lean(),
    ]);

    const userChannelMap = new Map(
      userChannels.map((channel) => [channel.channel_type_id.toString(), channel])
    );

    let channels = channelTypes.map((ct) => {
      const ctId = ct._id.toString();
      const userChannel = userChannelMap.get(ctId);
      return {
        id: ctId,
        type: ct.type,
        name: ct.name,
        color: ct.color,
        character_limit: ct.character_limit,
        user_channel_id: userChannel ? userChannel._id.toString() : null,
        handle: userChannel?.handle ?? null,
        profile_image: userChannel?.profile_image ?? null,
        profile_url: userChannel?.profile_url ?? null,
        connected: userChannel?.is_connected ?? false,
        is_demo: Boolean(userChannel?.is_demo),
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
    });
  } catch (err) {
    console.error("Error fetching channels:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
