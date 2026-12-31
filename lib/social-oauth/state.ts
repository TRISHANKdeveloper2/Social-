import { ChannelTypeEnum } from "@/constants/channels";
import { createHmac, timingSafeEqual } from "crypto";

function getOAuthStateSecret(): string {
  const secret = process.env.CHANNEL_OAUTH_STATE_SECRET;
  if (!secret) {
    throw new Error("CHANNEL_OAUTH_STATE_SECRET is not defined");
  }
  return secret;
}

export type OAuthStatePayload = {
  userId: string;
  workspaceId?: string;
  channelTypeId: string;
  channelType: ChannelTypeEnum;
  accountMode?: "personal" | "organization";
  redirectTo?: string;
  exp: number;
};

export function createOAuthState(
  payload: Omit<OAuthStatePayload, "exp"> & {
    expiresInMs?: number;
  }
) {
  const statePayload: OAuthStatePayload = {
    ...payload,
    exp: Date.now() + (payload.expiresInMs ?? 10 * 60 * 1000),
  };
  const encodedState = Buffer.from(JSON.stringify(statePayload)).toString(
    "base64url"
  );
  const signature = createHmac("sha256", getOAuthStateSecret())
    .update(encodedState)
    .digest("base64url");

  return `${encodedState}.${signature}`;
}

export function verifyOAuthState(state: string): OAuthStatePayload {
  const [encodedState, signature] = state.split(".");
  if (!encodedState || !signature) {
    throw new Error("Invalid state format");
  }
  const expectedSignature = createHmac("sha256", getOAuthStateSecret())
    .update(encodedState)
    .digest("base64url");

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSignature);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    throw new Error("Invalid state signature");
  }

  const statePayload = JSON.parse(
    Buffer.from(encodedState, "base64url").toString("utf-8")
  );
  if (!statePayload.exp || statePayload.exp < Date.now()) {
    throw new Error("OAuth state expired");
  }
  return statePayload;
}