import { ChannelTypeEnum } from "@/constants/channels";
import { connectDB } from "@/lib/db/mongodb";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { decrypt } from "@/lib/encryption";
import { ChannelType, SystemSetting, type AIProviderSetting } from "@/lib/models";
import { PROVIDER_DEFAULTS, type ResolvedOAuthConfig } from "./index";

export const DEVELOPER_PORTAL_URLS: Partial<Record<ChannelTypeEnum, string>> = {
  [ChannelTypeEnum.TWITTER]: "https://developer.x.com/en/portal/dashboard",
  [ChannelTypeEnum.LINKEDIN]: "https://www.linkedin.com/developers/apps",
  [ChannelTypeEnum.INSTAGRAM]: "https://developers.facebook.com/apps",
  [ChannelTypeEnum.FACEBOOK]: "https://developers.facebook.com/apps",
  [ChannelTypeEnum.THREADS]: "https://developers.facebook.com/apps",
  [ChannelTypeEnum.YOUTUBE]: "https://console.cloud.google.com/apis/credentials",
  [ChannelTypeEnum.TIKTOK]: "https://developers.tiktok.com/apps",
  [ChannelTypeEnum.BLUESKY]: "https://bsky.app/settings/app-passwords",
};

export function maskSecretValue(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) return "••••";
  return `••••${trimmed.slice(-4)}`;
}

export function safeDecrypt(value?: string | null): string | null {
  if (!value) return null;
  try {
    return decrypt(value);
  } catch (err) {
    console.warn("Failed to decrypt stored credential:", err);
    return null;
  }
}

export interface EffectiveSystemSettings {
  appUrl: string | null;
  enableDemoChannels: boolean;
  aiProvider: AIProviderSetting;
  geminiApiKey: string | null;
  openaiApiKey: string | null;
  openaiModel: string | null;
  hasDbGeminiKey: boolean;
  hasDbOpenaiKey: boolean;
  geminiKeyPreview: string | null;
  openaiKeyPreview: string | null;
  geminiSource: "database" | "env" | "none";
  openaiSource: "database" | "env" | "none";
}

export async function getEffectiveSystemSettings(): Promise<EffectiveSystemSettings> {
  await connectDB();
  const doc = await SystemSetting.findOne({ key: "global" })
    .select("+gemini_api_key +openai_api_key")
    .lean();

  const dbGemini = safeDecrypt(doc?.gemini_api_key);
  const envGemini = process.env.GEMINI_API_KEY?.trim() || null;
  const dbOpenai = safeDecrypt(doc?.openai_api_key);
  const envOpenai = process.env.OPENAI_API_KEY?.trim() || null;

  const geminiApiKey = dbGemini || envGemini;
  const openaiApiKey = dbOpenai || envOpenai;

  return {
    appUrl: doc?.app_url?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || null,
    enableDemoChannels:
      typeof doc?.enable_demo_channels === "boolean"
        ? doc.enable_demo_channels
        : process.env.ENABLE_DEMO_CHANNELS === "true",
    aiProvider: doc?.ai_provider || "auto",
    geminiApiKey,
    openaiApiKey,
    openaiModel:
      doc?.openai_model?.trim() || process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    hasDbGeminiKey: Boolean(dbGemini),
    hasDbOpenaiKey: Boolean(dbOpenai),
    geminiKeyPreview: maskSecretValue(geminiApiKey),
    openaiKeyPreview: maskSecretValue(openaiApiKey),
    geminiSource: dbGemini ? "database" : envGemini ? "env" : "none",
    openaiSource: dbOpenai ? "database" : envOpenai ? "env" : "none",
  };
}

export async function getAppBaseUrl(requestUrl?: string): Promise<string> {
  const settings = await getEffectiveSystemSettings();
  if (settings.appUrl) {
    return settings.appUrl.replace(/\/+$/, "");
  }
  if (requestUrl) {
    return new URL(requestUrl).origin;
  }
  return "http://localhost:3000";
}

export interface ChannelOAuthResolution {
  configured: boolean;
  configSource: "database" | "env" | "direct" | "none";
  missingKeys: string[];
  config: ResolvedOAuthConfig | null;
  clientIdPreview: string | null;
  hasClientId: boolean;
  hasClientSecret: boolean;
  hasDbCredentials: boolean;
  authUrlOverride: string | null;
  tokenUrlOverride: string | null;
  profileUrlOverride: string | null;
  scopesOverride: string | null;
  defaultAuthUrl: string | null;
  defaultTokenUrl: string | null;
  defaultProfileUrl: string | null;
  defaultScopes: string | null;
  portalUrl: string | null;
}

export function resolveChannelOAuthFromDoc(
  type: ChannelTypeEnum,
  doc?: {
    oauth_client_id?: string | null;
    oauth_client_secret?: string | null;
    oauth_auth_url?: string | null;
    oauth_token_url?: string | null;
    oauth_profile_url?: string | null;
    oauth_scopes?: string | null;
  } | null
): ChannelOAuthResolution {
  const defaults = PROVIDER_DEFAULTS[type];
  const portalUrl = DEVELOPER_PORTAL_URLS[type] ?? null;

  if (type === ChannelTypeEnum.BLUESKY) {
    return {
      configured: true,
      configSource: "direct",
      missingKeys: [],
      config: null,
      clientIdPreview: null,
      hasClientId: false,
      hasClientSecret: false,
      hasDbCredentials: false,
      authUrlOverride: null,
      tokenUrlOverride: null,
      profileUrlOverride: null,
      scopesOverride: null,
      defaultAuthUrl: null,
      defaultTokenUrl: null,
      defaultProfileUrl: null,
      defaultScopes: null,
      portalUrl,
    };
  }

  const dbClientId = safeDecrypt(doc?.oauth_client_id);
  const dbClientSecret = safeDecrypt(doc?.oauth_client_secret);
  const envClientId = process.env[`${type}_CLIENT_ID`]?.trim() || null;
  const envClientSecret = process.env[`${type}_CLIENT_SECRET`]?.trim() || null;

  const clientId = dbClientId || envClientId;
  const clientSecret = dbClientSecret || envClientSecret;

  const authUrl =
    doc?.oauth_auth_url?.trim() ||
    process.env[`${type}_AUTH_URL`]?.trim() ||
    defaults?.authUrl ||
    null;
  const tokenUrl =
    doc?.oauth_token_url?.trim() ||
    process.env[`${type}_TOKEN_URL`]?.trim() ||
    defaults?.tokenUrl ||
    null;
  const profileUrl =
    doc?.oauth_profile_url?.trim() ||
    process.env[`${type}_PROFILE_URL`]?.trim() ||
    defaults?.profileUrl ||
    null;
  const rawScopes =
    doc?.oauth_scopes?.trim() ||
    process.env[`${type}_SCOPES`]?.trim() ||
    defaults?.scopes ||
    null;

  const missingKeys: string[] = [];
  if (!clientId) missingKeys.push(`${type}_CLIENT_ID`);
  if (!clientSecret) missingKeys.push(`${type}_CLIENT_SECRET`);
  if (!authUrl) missingKeys.push(`${type}_AUTH_URL`);
  if (!tokenUrl) missingKeys.push(`${type}_TOKEN_URL`);
  if (!profileUrl) missingKeys.push(`${type}_PROFILE_URL`);
  if (!rawScopes) missingKeys.push(`${type}_SCOPES`);

  const configured = missingKeys.length === 0;
  const hasDbCredentials = Boolean(dbClientId || dbClientSecret);
  const configSource: ChannelOAuthResolution["configSource"] = configured
    ? hasDbCredentials
      ? "database"
      : "env"
    : "none";

  const config: ResolvedOAuthConfig | null = configured
    ? {
        authUrl: authUrl!,
        tokenUrl: tokenUrl!,
        profileUrl: profileUrl!,
        clientId: clientId!,
        clientSecret: clientSecret!,
        scope: rawScopes!
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        pkce: Boolean(defaults?.pkce),
        scopeSeparator: defaults?.scopeSeparator ?? " ",
        extraAuthParams: defaults?.extraAuthParams,
      }
    : null;

  return {
    configured,
    configSource,
    missingKeys,
    config,
    clientIdPreview: maskSecretValue(clientId),
    hasClientId: Boolean(clientId),
    hasClientSecret: Boolean(clientSecret),
    hasDbCredentials,
    authUrlOverride: doc?.oauth_auth_url?.trim() || null,
    tokenUrlOverride: doc?.oauth_token_url?.trim() || null,
    profileUrlOverride: doc?.oauth_profile_url?.trim() || null,
    scopesOverride: doc?.oauth_scopes?.trim() || null,
    defaultAuthUrl: defaults?.authUrl ?? null,
    defaultTokenUrl: defaults?.tokenUrl ?? null,
    defaultProfileUrl: defaults?.profileUrl ?? null,
    defaultScopes: defaults?.scopes ?? null,
    portalUrl,
  };
}

export async function getResolvedOAuthForType(
  type: ChannelTypeEnum
): Promise<ChannelOAuthResolution> {
  await ensureBaseSeedData();
  const doc = await ChannelType.findOne({ type })
    .select(
      "+oauth_client_id +oauth_client_secret oauth_auth_url oauth_token_url oauth_profile_url oauth_scopes"
    )
    .lean();
  return resolveChannelOAuthFromDoc(type, doc);
}
