import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { ChannelTypeEnum } from "@/constants/channels";
import { requireAuth } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { ChannelType } from "@/lib/models";
import { getOAuthProvider } from "@/lib/social-oauth";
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

    const provider = getOAuthProvider(channelType.type as ChannelTypeEnum);
    const state = createOAuthState({
      userId: user._id.toString(),
      channelTypeId: channelType._id.toString(),
      channelType: channelType.type as ChannelTypeEnum,
      redirectTo,
    });

    const callbackUrl = `${appUrl}/api/channel/callback`;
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
