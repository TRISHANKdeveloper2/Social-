import { NextRequest, NextResponse } from "next/server";
import { canUseAIFeatures } from "@/lib/auth/constants";
import { requireAuth } from "@/lib/auth/session";
import { AINotConfiguredError, generateAICompletion } from "@/lib/ai";

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    if (!canUseAIFeatures(user.plan, user.role)) {
      return NextResponse.json(
        { error: "AI Idea generation requires Pro or Premium plan" },
        { status: 403 }
      );
    }

    const { businessType, targetAudience } = await request.json();
    if (!businessType || !targetAudience) {
      return NextResponse.json(
        { error: "Missing businessType or targetAudience" },
        { status: 400 }
      );
    }

    const text = await generateAICompletion([
      {
        role: "system",
        content: `You are a social media content ideation assistant.
Return only valid JSON.
The response must be an object with an "ideas" array.
Each item must have: "title" and "description".
Generate 3 ideas.
Keep titles catchy.
Keep descriptions practical and specific.
Do not use markdown formatting like **, *, #, or backticks.
Return plain text only inside the JSON strings.`,
      },
      {
        role: "user",
        content: `Business type: ${businessType}. Target audience: ${targetAudience}.`,
      },
    ]);

    const parsed = JSON.parse(text) as {
      ideas?: { title: string; description: string }[];
    };
    const ideas = Array.isArray(parsed.ideas) ? parsed.ideas.slice(0, 3) : [];

    return NextResponse.json({ ideas });
  } catch (err) {
    if (err instanceof AINotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("Error generating ideas:", err);
    return NextResponse.json(
      { error: "Failed to generate ideas" },
      { status: 500 }
    );
  }
}
