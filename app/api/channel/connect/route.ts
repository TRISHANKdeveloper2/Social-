import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { ChannelTypeEnum } from "@/constants/channels";
import { requireAuth } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { ChannelType, UserChannel } from "@/lib/models";
import {
  getMissingOAuthKeys,
  getOAuthProvider,
  isOAuthConfigured,
} from "@/lib/social-oauth";
import { createPkcePair, getPkceCookieName } from "@/lib/social-oauth/pkce";
import { createOAuthState } from "@/lib/social-oauth/state";

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    await ensureBaseSeedData();

    const { channelTypeId } = await request.json();
    if (!channelTypeId || !mongoose.isValidObjectId(channelTypeId)) {
      return NextResponse.json(
        { error: "Valid channel type ID is required" },
        { status: 400 }
      );
    }

    const channelType = await ChannelType.findOne({
      _id: channelTypeId,
      is_enabled: true,
    }).lean();

    if (!channelType) {
      return NextResponse.json(
        { error: "Channel type not found" },
        { status: 404 }
      );
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const redirectTo = `${appUrl}/settings`;
    const callbackUrl = `${appUrl}/api/channel/callback`;
    const typeEnum = channelType.type as ChannelTypeEnum;

    if (typeEnum === ChannelTypeEnum.BLUESKY) {
      return NextResponse.json(
        {
          authMethod: "app_password",
          url: `${redirectTo}?connect=BLUESKY`,
        },
        { status: 200 }
      );
    }

    if (!isOAuthConfigured(typeEnum)) {
      // Optional demo mode ONLY when explicitly enabled via env flag
      if (process.env.ENABLE_DEMO_CHANNELS === "true") {
        const cleanHandle = `demo_${channelType.type.toLowerCase()}`;
        await UserChannel.findOneAndUpdate(
          { user_id: user._id, channel_type_id: channelType._id },
          {
            $set: {
              organization_id: user.organizationId ?? null,
              provider_account_id: `demo_${channelType.type.toLowerCase()}_${user._id
                .toString()
                .slice(-6)}`,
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

      const missingKeys = getMissingOAuthKeys(typeEnum);
      return NextResponse.json(
        {
          error: `${channelType.name} real OAuth is not configured yet. Add ${missingKeys.join(
            ", "
          )} in Render Environment Variables.`,
          missingKeys,
          callbackUrl,
        },
        { status: 400 }
      );
    }

    const provider = getOAuthProvider(typeEnum);
    const state = createOAuthState({
      userId: user._id.toString(),
      channelTypeId: channelType._id.toString(),
      channelType: typeEnum,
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
