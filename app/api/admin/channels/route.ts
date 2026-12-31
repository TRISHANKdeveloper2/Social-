import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { ChannelTypeEnum } from "@/constants/channels";
import { USER_ROLES } from "@/lib/auth/constants";
import { requireRole } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { encrypt } from "@/lib/encryption";
import { ChannelType } from "@/lib/models";
import {
  getAppBaseUrl,
  resolveChannelOAuthFromDoc,
} from "@/lib/social-oauth/config";

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    await ensureBaseSeedData();
    const [channels, appUrl] = await Promise.all([
      ChannelType.find({})
        .select(
          "+oauth_client_id +oauth_client_secret oauth_auth_url oauth_token_url oauth_profile_url oauth_scopes type name color character_limit is_enabled"
        )
        .sort({ createdAt: 1 })
        .lean(),
      getAppBaseUrl(request.url),
    ]);

    return NextResponse.json({
      callbackUrl: `${appUrl}/api/channel/callback`,
      channels: channels.map((c) => {
        const typeEnum = c.type as ChannelTypeEnum;
        const resolved = resolveChannelOAuthFromDoc(typeEnum, c);
        return {
          id: c._id.toString(),
          type: c.type,
          name: c.name,
          color: c.color,
          character_limit: c.character_limit,
          is_enabled: c.is_enabled,
          configured: resolved.configured,
          config_source: resolved.configSource,
          missing_keys: resolved.missingKeys,
          has_client_id: resolved.hasClientId,
          has_client_secret: resolved.hasClientSecret,
          has_db_credentials: resolved.hasDbCredentials,
          client_id_preview: resolved.clientIdPreview,
          oauth_auth_url: resolved.authUrlOverride,
          oauth_token_url: resolved.tokenUrlOverride,
          oauth_profile_url: resolved.profileUrlOverride,
          oauth_scopes: resolved.scopesOverride,
          default_auth_url: resolved.defaultAuthUrl,
          default_token_url: resolved.defaultTokenUrl,
          default_profile_url: resolved.defaultProfileUrl,
          default_scopes: resolved.defaultScopes,
          portal_url: resolved.portalUrl,
        };
      }),
    });
  } catch (err) {
    console.error("Admin list channels error:", err);
    return NextResponse.json(
      { error: "Failed to fetch channel types" },
      { status: 500 }
    );
  }
}

const patchChannelSchema = z.object({
  id: z.string(),
  is_enabled: z.boolean().optional(),
  character_limit: z.number().int().min(10).max(100000).optional(),
  oauth_client_id: z.string().trim().optional(),
  oauth_client_secret: z.string().trim().optional(),
  oauth_auth_url: z.string().trim().optional().nullable(),
  oauth_token_url: z.string().trim().optional().nullable(),
  oauth_profile_url: z.string().trim().optional().nullable(),
  oauth_scopes: z.string().trim().optional().nullable(),
  clear_credentials: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const { error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    const body = await request.json();
    const parsed = patchChannelSchema.safeParse(body);
    if (!parsed.success || !mongoose.isValidObjectId(parsed.data.id)) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const update: Record<string, unknown> = {};
    if (typeof parsed.data.is_enabled === "boolean") {
      update.is_enabled = parsed.data.is_enabled;
    }
    if (typeof parsed.data.character_limit === "number") {
      update.character_limit = parsed.data.character_limit;
    }

    if (parsed.data.clear_credentials) {
      update.oauth_client_id = null;
      update.oauth_client_secret = null;
      update.oauth_auth_url = null;
      update.oauth_token_url = null;
      update.oauth_profile_url = null;
      update.oauth_scopes = null;
    } else {
      if (parsed.data.oauth_client_id) {
        update.oauth_client_id = encrypt(parsed.data.oauth_client_id);
      }
      if (parsed.data.oauth_client_secret) {
        update.oauth_client_secret = encrypt(parsed.data.oauth_client_secret);
      }
      if (parsed.data.oauth_auth_url !== undefined) {
        update.oauth_auth_url = parsed.data.oauth_auth_url || null;
      }
      if (parsed.data.oauth_token_url !== undefined) {
        update.oauth_token_url = parsed.data.oauth_token_url || null;
      }
      if (parsed.data.oauth_profile_url !== undefined) {
        update.oauth_profile_url = parsed.data.oauth_profile_url || null;
      }
      if (parsed.data.oauth_scopes !== undefined) {
        update.oauth_scopes = parsed.data.oauth_scopes || null;
      }
    }

    const updated = await ChannelType.findByIdAndUpdate(
      parsed.data.id,
      { $set: update },
      { new: true }
    )
      .select(
        "+oauth_client_id +oauth_client_secret oauth_auth_url oauth_token_url oauth_profile_url oauth_scopes type name color character_limit is_enabled"
      )
      .lean();

    if (!updated) {
      return NextResponse.json(
        { error: "Channel type not found" },
        { status: 404 }
      );
    }

    const resolved = resolveChannelOAuthFromDoc(
      updated.type as ChannelTypeEnum,
      updated
    );

    return NextResponse.json({
      channel: {
        id: updated._id.toString(),
        type: updated.type,
        name: updated.name,
        color: updated.color,
        character_limit: updated.character_limit,
        is_enabled: updated.is_enabled,
        configured: resolved.configured,
        config_source: resolved.configSource,
        missing_keys: resolved.missingKeys,
        has_client_id: resolved.hasClientId,
        has_client_secret: resolved.hasClientSecret,
        has_db_credentials: resolved.hasDbCredentials,
        client_id_preview: resolved.clientIdPreview,
      },
    });
  } catch (err) {
    console.error("Admin update channel error:", err);
    return NextResponse.json(
      { error: "Failed to update channel type" },
      { status: 500 }
    );
  }
}
