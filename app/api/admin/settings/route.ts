import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { USER_ROLES } from "@/lib/auth/constants";
import { requireRole } from "@/lib/auth/session";
import { encrypt } from "@/lib/encryption";
import { SystemSetting } from "@/lib/models";
import { getEffectiveSystemSettings } from "@/lib/social-oauth/config";

export async function GET() {
  try {
    const { error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    const settings = await getEffectiveSystemSettings();
    return NextResponse.json({
      settings: {
        app_url: settings.appUrl || "",
        callback_url: settings.appUrl
          ? `${settings.appUrl.replace(/\/+$/, "")}/api/channel/callback`
          : "",
        enable_demo_channels: settings.enableDemoChannels,
        ai_provider: settings.aiProvider,
        openai_model: settings.openaiModel || "gpt-4o-mini",
        has_gemini_key: Boolean(settings.geminiApiKey),
        has_db_gemini_key: settings.hasDbGeminiKey,
        gemini_key_preview: settings.geminiKeyPreview,
        gemini_source: settings.geminiSource,
        has_openai_key: Boolean(settings.openaiApiKey),
        has_db_openai_key: settings.hasDbOpenaiKey,
        openai_key_preview: settings.openaiKeyPreview,
        openai_source: settings.openaiSource,
      },
    });
  } catch (err) {
    console.error("Admin get settings error:", err);
    return NextResponse.json(
      { error: "Failed to load platform settings" },
      { status: 500 }
    );
  }
}

const patchSettingsSchema = z.object({
  app_url: z.string().trim().optional().nullable(),
  enable_demo_channels: z.boolean().optional(),
  ai_provider: z.enum(["auto", "gemini", "openai"]).optional(),
  openai_model: z.string().trim().optional().nullable(),
  gemini_api_key: z.string().trim().optional(),
  openai_api_key: z.string().trim().optional(),
  clear_gemini_key: z.boolean().optional(),
  clear_openai_key: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const { error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    const body = await request.json();
    const parsed = patchSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const update: Record<string, unknown> = {};
    if (parsed.data.app_url !== undefined) {
      const cleaned = parsed.data.app_url?.replace(/\/+$/, "") || null;
      if (cleaned && !/^https?:\/\/.+/.test(cleaned)) {
        return NextResponse.json(
          { error: "App URL must start with http:// or https://" },
          { status: 400 }
        );
      }
      update.app_url = cleaned;
    }
    if (typeof parsed.data.enable_demo_channels === "boolean") {
      update.enable_demo_channels = parsed.data.enable_demo_channels;
    }
    if (parsed.data.ai_provider) {
      update.ai_provider = parsed.data.ai_provider;
    }
    if (parsed.data.openai_model !== undefined) {
      update.openai_model = parsed.data.openai_model || null;
    }
    if (parsed.data.clear_gemini_key) {
      update.gemini_api_key = null;
    } else if (parsed.data.gemini_api_key) {
      update.gemini_api_key = encrypt(parsed.data.gemini_api_key);
    }
    if (parsed.data.clear_openai_key) {
      update.openai_api_key = null;
    } else if (parsed.data.openai_api_key) {
      update.openai_api_key = encrypt(parsed.data.openai_api_key);
    }

    await SystemSetting.findOneAndUpdate(
      { key: "global" },
      { $set: update, $setOnInsert: { key: "global" } },
      { upsert: true, new: true }
    );

    const settings = await getEffectiveSystemSettings();
    return NextResponse.json({
      settings: {
        app_url: settings.appUrl || "",
        callback_url: settings.appUrl
          ? `${settings.appUrl.replace(/\/+$/, "")}/api/channel/callback`
          : "",
        enable_demo_channels: settings.enableDemoChannels,
        ai_provider: settings.aiProvider,
        openai_model: settings.openaiModel || "gpt-4o-mini",
        has_gemini_key: Boolean(settings.geminiApiKey),
        has_db_gemini_key: settings.hasDbGeminiKey,
        gemini_key_preview: settings.geminiKeyPreview,
        gemini_source: settings.geminiSource,
        has_openai_key: Boolean(settings.openaiApiKey),
        has_db_openai_key: settings.hasDbOpenaiKey,
        openai_key_preview: settings.openaiKeyPreview,
        openai_source: settings.openaiSource,
      },
    });
  } catch (err) {
    console.error("Admin update settings error:", err);
    return NextResponse.json(
      { error: "Failed to save platform settings" },
      { status: 500 }
    );
  }
}
