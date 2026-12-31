import { ChannelTypeEnum } from "@/constants/channels";
import { OAuthProvider, OAuthTokenResponse } from "./types";

interface ProviderDefaults {
  authUrl: string;
  tokenUrl: string;
  profileUrl: string;
  scopes: string;
  pkce?: boolean;
  scopeSeparator?: " " | ",";
  extraAuthParams?: Record<string, string>;
}

const PROVIDER_DEFAULTS: Partial<Record<ChannelTypeEnum, ProviderDefaults>> = {
  [ChannelTypeEnum.TWITTER]: {
    authUrl: "https://x.com/i/oauth2/authorize",
    tokenUrl: "https://api.x.com/2/oauth2/token",
    profileUrl:
      "https://api.x.com/2/users/me?user.fields=profile_image_url,username",
    scopes: "tweet.read,users.read,tweet.write,offline.access,media.write",
    pkce: true,
    scopeSeparator: " ",
  },
  [ChannelTypeEnum.LINKEDIN]: {
    authUrl: "https://www.linkedin.com/oauth/v2/authorization",
    tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
    profileUrl: "https://api.linkedin.com/v2/userinfo",
    scopes: "openid,profile,email,w_member_social",
    scopeSeparator: " ",
  },
  [ChannelTypeEnum.FACEBOOK]: {
    authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
    profileUrl: "https://graph.facebook.com/v21.0/me?fields=id,name,picture",
    scopes:
      "public_profile,pages_show_list,pages_read_engagement,pages_manage_posts",
    scopeSeparator: ",",
  },
  [ChannelTypeEnum.INSTAGRAM]: {
    authUrl: "https://www.instagram.com/oauth/authorize",
    tokenUrl: "https://api.instagram.com/oauth/access_token",
    profileUrl:
      "https://graph.instagram.com/me?fields=id,username,profile_picture_url",
    scopes: "instagram_business_basic,instagram_business_content_publish",
    scopeSeparator: ",",
  },
  [ChannelTypeEnum.THREADS]: {
    authUrl: "https://threads.net/oauth/authorize",
    tokenUrl: "https://graph.threads.net/oauth/access_token",
    profileUrl:
      "https://graph.threads.net/v1.0/me?fields=id,username,threads_profile_picture_url",
    scopes: "threads_basic,threads_content_publish",
    scopeSeparator: ",",
  },
  [ChannelTypeEnum.YOUTUBE]: {
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    profileUrl:
      "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
    scopes:
      "https://www.googleapis.com/auth/youtube.readonly,https://www.googleapis.com/auth/youtube.upload",
    scopeSeparator: " ",
    extraAuthParams: {
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
    },
  },
  [ChannelTypeEnum.TIKTOK]: {
    authUrl: "https://www.tiktok.com/v2/auth/authorize/",
    tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
    profileUrl:
      "https://open.tiktokapis.com/v2/user/info/?fields=open_id,avatar_url,display_name",
    scopes: "user.info.basic,video.publish",
    scopeSeparator: ",",
  },
};

function getEnvOrDefault(key: string, fallback?: string): string {
  const value = process.env[key]?.trim();
  if (value) return value;
  if (fallback) return fallback;
  throw new Error(`${key} is missing.`);
}

export function getMissingOAuthKeys(type: ChannelTypeEnum): string[] {
  if (type === ChannelTypeEnum.BLUESKY) {
    return [];
  }
  const missing: string[] = [];
  if (!process.env[`${type}_CLIENT_ID`]?.trim()) {
    missing.push(`${type}_CLIENT_ID`);
  }
  if (!process.env[`${type}_CLIENT_SECRET`]?.trim()) {
    missing.push(`${type}_CLIENT_SECRET`);
  }
  const defaults = PROVIDER_DEFAULTS[type];
  if (!defaults) {
    for (const suffix of ["AUTH_URL", "TOKEN_URL", "PROFILE_URL", "SCOPES"]) {
      if (!process.env[`${type}_${suffix}`]?.trim()) {
        missing.push(`${type}_${suffix}`);
      }
    }
  }
  return missing;
}

export function isOAuthConfigured(type: ChannelTypeEnum): boolean {
  if (type === ChannelTypeEnum.BLUESKY) return true;
  return getMissingOAuthKeys(type).length === 0;
}

function getConfig(type: ChannelTypeEnum) {
  const defaults = PROVIDER_DEFAULTS[type];
  const rawScopes = getEnvOrDefault(`${type}_SCOPES`, defaults?.scopes);
  return {
    authUrl: getEnvOrDefault(`${type}_AUTH_URL`, defaults?.authUrl),
    tokenUrl: getEnvOrDefault(`${type}_TOKEN_URL`, defaults?.tokenUrl),
    profileUrl: getEnvOrDefault(`${type}_PROFILE_URL`, defaults?.profileUrl),
    clientId: getEnvOrDefault(`${type}_CLIENT_ID`),
    clientSecret: getEnvOrDefault(`${type}_CLIENT_SECRET`),
    scope: rawScopes
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    pkce: Boolean(defaults?.pkce),
    scopeSeparator: defaults?.scopeSeparator ?? " ",
    extraAuthParams: defaults?.extraAuthParams,
  };
}

async function requestToken(type: ChannelTypeEnum, body: URLSearchParams) {
  const config = getConfig(type);
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };

  if (type === ChannelTypeEnum.TWITTER && config.clientSecret) {
    const authHeader = Buffer.from(
      `${config.clientId}:${config.clientSecret}`
    ).toString("base64");
    headers.Authorization = `Basic ${authHeader}`;
  }

  const response = await fetch(config.tokenUrl, {
    method: "POST",
    headers,
    body,
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error_description ||
        data?.error_message ||
        data?.error?.message ||
        data?.error ||
        `Token exchange failed: ${response.statusText}`
    );
  }

  return data;
}

async function exchangeMetaLongLivedToken(
  type: ChannelTypeEnum,
  shortLivedToken: string
): Promise<{ accessToken: string; expiresIn?: number } | null> {
  const config = getConfig(type);
  try {
    if (type === ChannelTypeEnum.INSTAGRAM) {
      const url = new URL("https://graph.instagram.com/access_token");
      url.searchParams.set("grant_type", "ig_exchange_token");
      url.searchParams.set("client_secret", config.clientSecret);
      url.searchParams.set("access_token", shortLivedToken);
      const res = await fetch(url.toString());
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.access_token) {
        return { accessToken: data.access_token, expiresIn: data.expires_in };
      }
    }
    if (type === ChannelTypeEnum.THREADS) {
      const url = new URL("https://graph.threads.net/access_token");
      url.searchParams.set("grant_type", "th_exchange_token");
      url.searchParams.set("client_secret", config.clientSecret);
      url.searchParams.set("access_token", shortLivedToken);
      const res = await fetch(url.toString());
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.access_token) {
        return { accessToken: data.access_token, expiresIn: data.expires_in };
      }
    }
  } catch (err) {
    console.warn(`Long-lived token exchange skipped for ${type}:`, err);
  }
  return null;
}

function createProvider(type: ChannelTypeEnum): OAuthProvider {
  const defaults = PROVIDER_DEFAULTS[type];
  const usePkce = Boolean(defaults?.pkce);

  return {
    type,
    getAuthorizationUrl: ({
      state,
      redirectUri,
      codeChallenge,
      codeChallengeMethod,
    }) => {
      const config = getConfig(type);
      const params = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: config.scope.join(config.scopeSeparator),
        state,
      });

      if (config.extraAuthParams) {
        Object.entries(config.extraAuthParams).forEach(([k, v]) => {
          params.set(k, v);
        });
      }

      if (usePkce && codeChallenge && codeChallengeMethod) {
        params.append("code_challenge", codeChallenge);
        params.append("code_challenge_method", codeChallengeMethod);
      }

      return `${config.authUrl}?${params.toString()}`;
    },

    exchangeCodeForToken: async ({
      code,
      redirectUri,
      codeVerifier,
    }): Promise<OAuthTokenResponse> => {
      const config = getConfig(type);
      const params = new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: config.clientId,
      });

      if (!usePkce) {
        params.append("client_secret", config.clientSecret);
      }
      if (codeVerifier) {
        params.append("code_verifier", codeVerifier);
      }

      const data = await requestToken(type, params);
      let accessToken: string = data.access_token;
      let expiresIn = Number(data.expires_in);

      if (
        type === ChannelTypeEnum.INSTAGRAM ||
        type === ChannelTypeEnum.THREADS
      ) {
        const longLived = await exchangeMetaLongLivedToken(type, accessToken);
        if (longLived) {
          accessToken = longLived.accessToken;
          if (longLived.expiresIn) expiresIn = Number(longLived.expiresIn);
        }
      }

      const expiresAt =
        expiresIn > 0
          ? new Date(Date.now() + expiresIn * 1000).toISOString()
          : null;

      return {
        accessToken,
        refreshToken: data.refresh_token ?? null,
        expiresAt,
      };
    },

    refreshToken: async ({ refreshToken, redirectUri }) => {
      const config = getConfig(type);
      const params = new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: config.clientId,
      });

      if (config.clientSecret) {
        params.append("client_secret", config.clientSecret);
      }
      if (redirectUri && type !== ChannelTypeEnum.YOUTUBE) {
        params.append("redirect_uri", redirectUri);
      }

      const data = await requestToken(type, params);
      const seconds = Number(data.expires_in);
      const expiresAt =
        seconds > 0
          ? new Date(Date.now() + seconds * 1000).toISOString()
          : null;

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? refreshToken,
        expiresAt,
      };
    },

    getProfile: async ({ accessToken }) => {
      const config = getConfig(type);
      const response = await fetch(config.profileUrl, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(
          `Failed to fetch ${type} profile (${response.status}): ${errText}`
        );
      }
      const data = await response.json();

      if (type === ChannelTypeEnum.YOUTUBE) {
        const item = Array.isArray(data?.items) ? data.items[0] : null;
        return {
          providerAccountId: item?.id ?? null,
          handle:
            item?.snippet?.customUrl?.replace(/^@/, "") ??
            item?.snippet?.title ??
            null,
          profileImage: item?.snippet?.thumbnails?.default?.url ?? null,
        };
      }

      const profileData = data?.data ?? data?.user ?? data;
      const providerAccountId =
        profileData?.id ?? profileData?.sub ?? profileData?.user_id ?? null;

      const handle =
        profileData?.username ??
        profileData?.screen_name ??
        profileData?.handle ??
        profileData?.name ??
        null;

      const profileImage =
        profileData?.threads_profile_picture_url ??
        profileData?.thread_profile_picture ??
        profileData?.profile_picture_url ??
        profileData?.profile_image_url ??
        profileData?.avatar_url ??
        profileData?.profile_image ??
        profileData?.picture?.data?.url ??
        profileData?.picture?.url ??
        (typeof profileData?.picture === "string"
          ? profileData.picture
          : null) ??
        null;

      return {
        providerAccountId: providerAccountId ? String(providerAccountId) : null,
        handle: handle ? String(handle) : null,
        profileImage: profileImage ? String(profileImage) : null,
      };
    },
  };
}

const PROVIDERS: Partial<Record<ChannelTypeEnum, OAuthProvider>> = {
  [ChannelTypeEnum.TWITTER]: createProvider(ChannelTypeEnum.TWITTER),
  [ChannelTypeEnum.LINKEDIN]: createProvider(ChannelTypeEnum.LINKEDIN),
  [ChannelTypeEnum.INSTAGRAM]: createProvider(ChannelTypeEnum.INSTAGRAM),
  [ChannelTypeEnum.FACEBOOK]: createProvider(ChannelTypeEnum.FACEBOOK),
  [ChannelTypeEnum.THREADS]: createProvider(ChannelTypeEnum.THREADS),
  [ChannelTypeEnum.YOUTUBE]: createProvider(ChannelTypeEnum.YOUTUBE),
  [ChannelTypeEnum.TIKTOK]: createProvider(ChannelTypeEnum.TIKTOK),
};

export function getOAuthProvider(type: ChannelTypeEnum): OAuthProvider {
  const provider = PROVIDERS[type];
  if (!provider) {
    throw new Error(`${type} uses direct session login instead of OAuth`);
  }
  return provider;
}

export async function refreshBlueskySession(refreshJwt: string) {
  const res = await fetch(
    "https://bsky.social/xrpc/com.atproto.server.refreshSession",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${refreshJwt}`,
      },
    }
  );
  const data = await res.json();
  if (!res.ok || !data?.accessJwt) {
    throw new Error(data?.message || "Failed to refresh Bluesky session");
  }
  return {
    accessToken: data.accessJwt as string,
    refreshToken: (data.refreshJwt as string) ?? refreshJwt,
    expiresAt: new Date(Date.now() + 90 * 60 * 1000).toISOString(),
  };
}

export async function refreshOauthToken(
  type: ChannelTypeEnum,
  refreshToken: string,
  redirectUri: string
) {
  if (type === ChannelTypeEnum.BLUESKY) {
    return refreshBlueskySession(refreshToken);
  }
  const provider = getOAuthProvider(type);
  if (!provider.refreshToken) {
    throw new Error("Refresh token not supported for this provider");
  }
  return provider.refreshToken({ refreshToken, redirectUri });
}
