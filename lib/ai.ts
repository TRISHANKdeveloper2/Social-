import { getEffectiveSystemSettings } from "@/lib/social-oauth/config";

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

export class AINotConfiguredError extends Error {
  constructor() {
    super(
      "AI provider is not configured yet. Add GEMINI_API_KEY or OPENAI_API_KEY in Super Admin → Platform Settings."
    );
    this.name = "AINotConfiguredError";
  }
}

export async function generateAICompletion(
  messages: ChatMessage[]
): Promise<string> {
  const settings = await getEffectiveSystemSettings();
  const preferred = settings.aiProvider;

  const tryGemini =
    preferred === "gemini" ||
    (preferred === "auto" && Boolean(settings.geminiApiKey));
  const tryOpenAI =
    preferred === "openai" ||
    (preferred === "auto" && !settings.geminiApiKey && Boolean(settings.openaiApiKey));

  if (tryGemini && settings.geminiApiKey) {
    const systemText = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");
    const userText = messages
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join("\n\n");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${encodeURIComponent(
      settings.geminiApiKey
    )}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: systemText
          ? { parts: [{ text: systemText }] }
          : undefined,
        contents: [{ role: "user", parts: [{ text: userText }] }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API request failed (${response.status})`);
    }
    const data = await response.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  }

  if (tryOpenAI && settings.openaiApiKey) {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: settings.openaiModel || "gpt-4o-mini",
        messages,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API request failed (${response.status})`);
    }
    const data = await response.json();
    return data?.choices?.[0]?.message?.content?.trim() ?? "";
  }

  throw new AINotConfiguredError();
}
