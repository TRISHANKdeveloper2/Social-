import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ChannelTypeEnum } from "@/constants/channels";
import {
  hasWorkspacePermission,
  isChannelAllowedForUser,
} from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { encrypt } from "@/lib/encryption";
import { ChannelType, UserChannel } from "@/lib/models";

import { ensureActiveWorkspace } from "@/lib/workspaces";

const blueskyConnectSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Please enter your Bluesky handle (e.g. name.bsky.social)"),
  appPassword: z
    .string()
    .trim()
    .min(4, "Please enter your Bluesky App Password"),
});

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const canConnect = await hasWorkspacePermission(user, "channels:connect");
    if (!canConnect) {
      return NextResponse.json(
        { error: "Your role does not have permission to connect channels." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = blueskyConnectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    await ensureBaseSeedData();
    const { activeWorkspaceId } = await ensureActiveWorkspace(user);
    const channelType = await ChannelType.findOne({
      type: ChannelTypeEnum.BLUESKY,
      is_enabled: true,
    }).lean();

    if (!channelType) {
      return NextResponse.json(
        { error: "Bluesky channel is not enabled" },
        { status: 404 }
      );
    }

    const allowed = await isChannelAllowedForUser(user, ChannelTypeEnum.BLUESKY);
    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "Access to Bluesky is not enabled for your account. Contact Super Admin.",
        },
        { status: 403 }
      );
    }

    const identifier = parsed.data.identifier.replace(/^@/, "");
    const sessionRes = await fetch(
      "https://bsky.social/xrpc/com.atproto.server.createSession",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password: parsed.data.appPassword,
        }),
      }
    );

    const sessionData = await sessionRes.json();
    if (!sessionRes.ok || !sessionData?.accessJwt || !sessionData?.did) {
      return NextResponse.json(
        {
          error:
            sessionData?.message ||
            "Invalid Bluesky handle or App Password. Create an App Password at bsky.app/settings/app-passwords.",
        },
        { status: 401 }
      );
    }

    let profileImage: string | null = null;
    try {
      const profileRes = await fetch(
        `https://bsky.social/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(
          sessionData.did
        )}`,
        {
          headers: { Authorization: `Bearer ${sessionData.accessJwt}` },
        }
      );
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        profileImage = profileData?.avatar ?? null;
      }
    } catch {
      // Optional avatar lookup
    }

    const handle: string = sessionData.handle || identifier;

    await UserChannel.findOneAndUpdate(
      {
        user_id: user._id,
        workspace_id: activeWorkspaceId,
        channel_type_id: channelType._id,
      },
      {
        $set: {
          organization_id: user.organizationId ?? null,
          workspace_id: activeWorkspaceId,
          provider_account_id: sessionData.did,
          handle,
          profile_image: profileImage,
          profile_url: `https://bsky.app/profile/${handle}`,
          access_token: encrypt(sessionData.accessJwt),
          refresh_token: encrypt(sessionData.refreshJwt ?? null),
          token_expires_at: new Date(Date.now() + 90 * 60 * 1000),
          is_connected: true,
          is_active: true,
          is_demo: false,
        },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      handle,
      did: sessionData.did,
    });
  } catch (err) {
    console.error("Bluesky connect error:", err);
    return NextResponse.json(
      { error: "Failed to connect Bluesky account" },
      { status: 500 }
    );
  }
}
