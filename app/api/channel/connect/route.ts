import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { ChannelTypeEnum } from "@/constants/channels";
import {
  hasWorkspacePermission,
  isChannelAllowedForUser,
} from "@/lib/auth/permissions";
import { requireAuth } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { ChannelType, UserChannel } from "@/lib/models";
import { getOAuthProvider } from "@/lib/social-oauth";
import {
  getAppBaseUrl,
  getEffectiveSystemSettings,
  resolveChannelOAuthFromDoc,
} from "@/lib/social-oauth/config";
import {
  getLinkedInScopesForMode,
  type LinkedInAccountMode,
} from "@/lib/social-oauth/linkedin";
import { createPkcePair, getPkceCookieName } from "@/lib/social-oauth/pkce";
import { createOAuthState } from "@/lib/social-oauth/state";

import { ensureActiveWorkspace } from "@/lib/workspaces";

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

    await ensureBaseSeedData();
    const { activeWorkspaceId } = await ensureActiveWorkspace(user);

    const body = await request.json();
    const channelTypeId = body?.channelTypeId as string | undefined;
    const rawAccountMode = body?.accountMode;
    const accountMode: LinkedInAccountMode =
      rawAccountMode === "organization" ? "organization" : "personal";

    if (!channelTypeId || !mongoose.isValidObjectId(channelTypeId)) {
      return NextResponse.json(
        { error: "Valid channel type ID is required" },
        { status: 400 }
      );
    }

    const [channelType, appUrl, systemSettings] = await Promise.all([
      ChannelType.findOne({ _id: channelTypeId, is_enabled: true })
        .select(
          "+oauth_client_id +oauth_client_secret oauth_auth_url oauth_token_url oauth_profile_url oauth_scopes type name"
        )
        .lean(),
      getAppBaseUrl(request.url),
      getEffectiveSystemSettings(),
    ]);

    if (!channelType) {
      return NextResponse.json(
        { error: "Channel type not found" },
        { status: 404 }
      );
    }

    const allowed = await isChannelAllowedForUser(user, channelType.type);
    if (!allowed) {
      return NextResponse.json(
        {
          error: `Access to ${channelType.name} is not enabled for your account. Contact Super Admin.`,
        },
        { status: 403 }
      );
    }

    const redirectTo = `${appUrl}/settings`;
    const callbackUrl = `${appUrl}/api/channel/callback`;
    const typeEnum = channelType.type as ChannelTypeEnum;

    if (typeEnum === ChannelTypeEnum.BLUESKY) {
      return NextResponse.json({
        authMethod: "app_password",
        url: `${redirectTo}?connect=BLUESKY`,
      });
    }

    const resolved = resolveChannelOAuthFromDoc(typeEnum, channelType);

    if (!resolved.configured || !resolved.config) {
      if (systemSettings.enableDemoChannels) {
        const isLinkedInOrg =
          typeEnum === ChannelTypeEnum.LINKEDIN && accountMode === "organization";
        const cleanHandle = isLinkedInOrg
          ? "demo_linkedin_company"
          : `demo_${channelType.type.toLowerCase()}`;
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
              provider_account_id: `demo_${channelType.type.toLowerCase()}_${user._id
                .toString()
                .slice(-6)}`,
              account_type: isLinkedInOrg ? "organization" : "personal",
              account_name: isLinkedInOrg ? "Demo Company Page" : cleanHandle,
              handle: cleanHandle,
              profile_image: null,
              profile_url: null,
              access_token: null,
              refresh_token: null,
              token_expires_at: null,
              is_connected: true,
              is_active: true,
              is_demo: true,
            },
          },
          { upsert: true, new: true }
        );
        const url = new URL(redirectTo);
        url.searchParams.set("connected", "true");
        url.searchParams.set("demo", "true");
        url.searchParams.set("channelType", channelType.type);
        return NextResponse.json({ url: url.toString(), demo: true });
      }

      return NextResponse.json(
        {
          error: `${channelType.name} real OAuth is not configured yet. Configure ${resolved.missingKeys.join(
            ", "
          )} in Super Admin → Channel Platforms.`,
          missingKeys: resolved.missingKeys,
          callbackUrl,
        },
        { status: 400 }
      );
    }

    const effectiveConfig =
      typeEnum === ChannelTypeEnum.LINKEDIN
        ? {
            ...resolved.config,
            scope: getLinkedInScopesForMode(accountMode, resolved.config.scope),
          }
        : resolved.config;

    const provider = getOAuthProvider(typeEnum, effectiveConfig);
    const state = createOAuthState({
      userId: user._id.toString(),
      workspaceId: activeWorkspaceId.toString(),
      channelTypeId: channelType._id.toString(),
      channelType: typeEnum,
      accountMode: typeEnum === ChannelTypeEnum.LINKEDIN ? accountMode : undefined,
      redirectTo,
    });

    const pkce =
      channelType.type === ChannelTypeEnum.TWITTER ? createPkcePair() : null;

    const url = provider.getAuthorizationUrl({
      state,
      redirectUri: callbackUrl,
      codeChallenge: pkce?.codeChallenge,
      codeChallengeMethod: pkce?.codeChallengeMethod,
    });

    const response = NextResponse.json({ url });

    if (pkce) {
      response.cookies.set(getPkceCookieName(state), pkce.codeVerifier, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 10,
      });
    }

    return response;
  } catch (err) {
    console.error("Error connecting channel:", err);
    return NextResponse.json(
      { error: "Failed to connect channel" },
      { status: 500 }
    );
  }
}
