import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { canUseAIFeatures } from "@/lib/auth/constants";
import { requireAuth } from "@/lib/auth/session";
import { AINotConfiguredError, generateAICompletion } from "@/lib/ai";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { ChannelType } from "@/lib/models";

const ACTIONS = ["generate", "rephrase", "shorten", "expand"] as const;
type ActionType = (typeof ACTIONS)[number];

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    if (!canUseAIFeatures(user.plan, user.role)) {
      return NextResponse.json(
        { error: "AI Post generation requires Pro or Premium plan" },
        { status: 403 }
      );
    }

    const { action, content = "", prompt = "", channelId } =
      await request.json();

    if (!ACTIONS.includes(action as ActionType)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
    if (action === "generate" && !String(prompt).trim()) {
      return NextResponse.json(
        { error: "Prompt is required for generate action" },
        { status: 400 }
      );
    }

    let channelType: string | undefined;
    let characterLimit: number | undefined;

    if (channelId) {
      await ensureBaseSeedData();
      if (!mongoose.isValidObjectId(channelId)) {
        return NextResponse.json(
          { error: "Invalid channel ID" },
          { status: 400 }
        );
      }
      const channelData = await ChannelType.findById(channelId)
        .select("type character_limit")
        .lean();
      if (!channelData) {
        return NextResponse.json(
          { error: "Channel not found" },
          { status: 404 }
        );
      }
      channelType = channelData.type;
      characterLimit = channelData.character_limit;
    }

    const text = await generateAICompletion([
      {
        role: "system",
        content: buildSystemPrompt(channelType, characterLimit),
      },
      {
        role: "user",
        content: buildPrompt(action, content, prompt),
      },
    ]);

    return NextResponse.json({ content: text });
  } catch (err) {
    if (err instanceof AINotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("Error generating post:", err);
    return NextResponse.json(
      { error: "Failed to generate post" },
      { status: 500 }
    );
  }
}

function buildSystemPrompt(channelType?: string, characterLimit?: number) {
  const systemPrompt = [
    "You are a social media writing assistant.",
    "Return only the final post text.",
    "Do not add quotes, labels, bullet points, or explanations.",
    "Do not use markdown formatting like **, *, #, or backticks.",
    "Return plain text only.",
  ];
  if (channelType) {
    systemPrompt.push(
      `Write for ${channelType}. Match the platform's tone, style, expected length, and relevant hashtags.`
    );
  }
  if (characterLimit) {
    systemPrompt.push(
      `Must be less than the maximum character limit: ${characterLimit}.`
    );
  }
  return systemPrompt.join("\n");
}

function buildPrompt(action: ActionType, content: string, prompt: string) {
  if (action === "generate") {
    return `Write one clean social media post based on this request:\n${prompt}`;
  }
  if (!content.trim()) {
    throw new Error("Content is required for this action");
  }
  if (action === "rephrase") {
    return `Rephrase this social media post while keeping the meaning:\n${content}`;
  }
  if (action === "shorten") {
    return `Shorten this social media post while keeping the key message:\n${content}`;
  }
  return `Expand this social media post with more helpful detail while keeping the same tone:\n${content}`;
}