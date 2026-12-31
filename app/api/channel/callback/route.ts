import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { ensureActiveWorkspace } from "@/lib/workspaces";
import { ChannelTypeEnum } from "@/constants/channels";
import { getCurrentUser } from "@/lib/auth/session";
import { encrypt } from "@/lib/encryption";
import { PendingOAuthConnection, UserChannel } from "@/lib/models";
import { getOAuthProvider } from "@/lib/social-oauth";
import {
  getAppBaseUrl,
  getResolvedOAuthForType,
} from "@/lib/social-oauth/config";
import { fetchLinkedInOrganizations } from "@/lib/social-oauth/linkedin";
import { getPkceCookieName } from "@/lib/social-oauth/pkce";
import { verifyOAuthState } from "@/lib/social-oauth/state";
import { OAuthProvider } from "@/lib/social-oauth/types";

function buildRedirectUrl(
  appUrl: string,
  redirectTo: string,
  params: Record<string, string>
) {
  const url = new URL(redirectTo, appUrl);
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const appUrl = await getAppBaseUrl(request.url);
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const stateParams = searchParams.get("state");
  const providerError = searchParams.get("error");
  const providerErrorDesc = searchParams.get("error_description");

  if (!stateParams) {
    return buildRedirectUrl(appUrl, "/settings", {
      connected: "false",
      error: "missing_state",
    });
  }

  const pkceCookieName = getPkceCookieName(stateParams);

  try {
    const state = verifyOAuthState(stateParams);
    const redirectTo = state?.redirectTo || `${appUrl}/settings`;
    const codeVerifier =
      state.channelType === ChannelTypeEnum.TWITTER
        ? request.cookies.get(pkceCookieName)?.value
        : undefined;

    if (providerError) {
      const response = buildRedirectUrl(appUrl, redirectTo, {
        connected: "false",
        channelType: state.channelType,
        error: providerErrorDesc || providerError,
      });
      response.cookies.delete(pkceCookieName);
      return response;
    }

    if (!code) {
      const response = buildRedirectUrl(appUrl, redirectTo, {
        connected: "false",
        channelType: state.channelType,
        error: "missing_code",
      });
      response.cookies.delete(pkceCookieName);
      return response;
    }

    const user = await getCurrentUser();
    if (!user || user._id.toString() !== state.userId) {
      const response = buildRedirectUrl(appUrl, redirectTo, {
        connected: "false",
        channelType: state.channelType,
        error: "missing_user",
      });
      response.cookies.delete(pkceCookieName);
      return response;
    }

    const resolved = await getResolvedOAuthForType(state.channelType);
    const provider = getOAuthProvider(
      state.channelType,
      resolved.config
    ) as OAuthProvider;
    const redirectUri = `${appUrl}/api/channel/callback`;

    const token = await provider.exchangeCodeForToken({
      code,
      redirectUri,
      codeVerifier,
    });

    const profile = await provider.getProfile({
      accessToken: token.accessToken,
    });

    const targetWorkspaceId =
      state.workspaceId && mongoose.isValidObjectId(state.workspaceId)
        ? new mongoose.Types.ObjectId(state.workspaceId)
        : (await ensureActiveWorkspace(user)).activeWorkspaceId;

    // Dynamic LinkedIn Company Page selection flow
    if (
      state.channelType === ChannelTypeEnum.LINKEDIN &&
      state.accountMode === "organization"
    ) {
      const organizations = await fetchLinkedInOrganizations(token.accessToken);
      if (organizations.length === 0) {
        const response = buildRedirectUrl(appUrl, redirectTo, {
          connected: "false",
          channelType: state.channelType,
          error:
            "No LinkedIn Company Pages found where this account is an approved Administrator.",
        });
        response.cookies.delete(pkceCookieName);
        return response;
      }

      const encryptedAccessToken = encrypt(token.accessToken);
      if (!encryptedAccessToken) {
        throw new Error("Failed to encrypt LinkedIn access token.");
      }

      const pending = await PendingOAuthConnection.create({
        user_id: user._id,
        workspace_id: targetWorkspaceId,
        channel_type_id: new mongoose.Types.ObjectId(state.channelTypeId),
        channel_type: state.channelType,
        access_token: encryptedAccessToken,
        refresh_token: token.refreshToken ? encrypt(token.refreshToken) : null,
        token_expires_at: token.expiresAt ? new Date(token.expiresAt) : null,
        personal_account: {
          providerAccountId: profile.providerAccountId ?? null,
          handle: profile.handle ?? null,
          name: profile.handle ?? null,
          profileImage: profile.profileImage ?? null,
        },
        organizations,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      });

      const response = buildRedirectUrl(appUrl, redirectTo, {
        channelType: state.channelType,
        selectAccount: pending._id.toString(),
      });
      response.cookies.delete(pkceCookieName);
      return response;
    }

    await UserChannel.findOneAndUpdate(
      {
        user_id: user._id,
        workspace_id: targetWorkspaceId,
        channel_type_id: state.channelTypeId,
      },
      {
        $set: {
          organization_id: user.organizationId ?? null,
          workspace_id: targetWorkspaceId,
          provider_account_id: profile.providerAccountId ?? null,
          account_type: "personal",
          account_name: profile.handle ?? null,
          handle: profile.handle ?? null,
          profile_image: profile.profileImage ?? null,
          access_token: encrypt(token.accessToken),
          refresh_token: token.refreshToken ? encrypt(token.refreshToken) : null,
          token_expires_at: token.expiresAt ? new Date(token.expiresAt) : null,
          is_connected: true,
          is_active: true,
          is_demo: false,
        },
      },
      { upsert: true, new: true }
    );

    const response = buildRedirectUrl(appUrl, redirectTo, {
      connected: "true",
      channelType: state.channelType,
    });
    response.cookies.delete(pkceCookieName);
    return response;
  } catch (err) {
    console.error("OAuth callback error:", err);
    const message =
      err instanceof Error ? err.message : "oauth_callback_failed";
    const response = buildRedirectUrl(appUrl, "/settings", {
      connected: "false",
      error: message,
    });
    response.cookies.delete(pkceCookieName);
    return response;
  }
}
