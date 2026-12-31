"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

interface PlatformSettingsData {
  app_url: string;
  callback_url: string;
  enable_demo_channels: boolean;
  ai_provider: "auto" | "gemini" | "openai";
  openai_model: string;
  has_gemini_key: boolean;
  has_db_gemini_key: boolean;
  gemini_key_preview: string | null;
  gemini_source: "database" | "env" | "none";
  has_openai_key: boolean;
  has_db_openai_key: boolean;
  openai_key_preview: string | null;
  openai_source: "database" | "env" | "none";
}

export default function PlatformSettingsTab() {
  const queryClient = useQueryClient();
  const [appUrlDraft, setAppUrlDraft] = useState<string | null>(null);
  const [demoDraft, setDemoDraft] = useState<boolean | null>(null);
  const [aiProviderDraft, setAiProviderDraft] = useState<
    "auto" | "gemini" | "openai" | null
  >(null);
  const [openaiModelDraft, setOpenaiModelDraft] = useState<string | null>(null);
  const [geminiKey, setGeminiKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");

  const { data, isPending } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const res = await fetch("/api/admin/settings");
      if (!res.ok) throw new Error("Failed to load platform settings");
      return res.json() as Promise<{ settings: PlatformSettingsData }>;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save settings");
      return json;
    },
    onSuccess: () => {
      toast.success("Platform settings saved");
      setGeminiKey("");
      setOpenaiKey("");
      setAppUrlDraft(null);
      setDemoDraft(null);
      setAiProviderDraft(null);
      setOpenaiModelDraft(null);
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      queryClient.invalidateQueries({ queryKey: ["admin-channels"] });
      queryClient.invalidateQueries({ queryKey: ["channels"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isPending || !data?.settings) {
    return (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );
  }

  const s = data.settings;
  const appUrl = appUrlDraft ?? s.app_url;
  const enableDemo = demoDraft ?? s.enable_demo_channels;
  const aiProvider = aiProviderDraft ?? s.ai_provider;
  const openaiModel = openaiModelDraft ?? s.openai_model;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      app_url: appUrl.trim() || null,
      enable_demo_channels: enableDemo,
      ai_provider: aiProvider,
      openai_model: openaiModel.trim() || null,
    };
    if (geminiKey.trim()) payload.gemini_api_key = geminiKey.trim();
    if (openaiKey.trim()) payload.openai_api_key = openaiKey.trim();
    saveMutation.mutate(payload);
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>General &amp; Channel Behavior</CardTitle>
          <CardDescription>
            Control your public callback URL and whether demo fallback connect
            is allowed when OAuth credentials are missing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2 max-w-xl">
            <Label htmlFor="platform-app-url">Public App URL</Label>
            <Input
              id="platform-app-url"
              value={appUrl}
              onChange={(e) => setAppUrlDraft(e.target.value)}
              placeholder="https://lemon-social-saas.onrender.com"
            />
            {appUrl && (
              <p className="text-xs text-muted-foreground">
                OAuth Callback URL:{" "}
                <code className="rounded bg-muted px-1 py-0.5">
                  {appUrl.replace(/\/+$/, "")}/api/channel/callback
                </code>
              </p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border p-4 max-w-xl">
            <div className="space-y-0.5 pr-4">
              <Label htmlFor="toggle-demo-channels">
                Allow Demo Channel Fallback
              </Label>
              <p className="text-xs text-muted-foreground">
                When OFF (recommended), unconfigured platforms ask for real
                OAuth credentials. When ON, users can connect sample demo
                channels for testing.
              </p>
            </div>
            <Switch
              id="toggle-demo-channels"
              checked={enableDemo}
              onCheckedChange={(checked) => setDemoDraft(checked)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AI Assistant Configuration</CardTitle>
          <CardDescription>
            Configure Gemini or OpenAI API keys for AI Post Assistant &amp;
            Content Idea Generator (encrypted with AES-256-GCM in MongoDB).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 max-w-xl">
          <div className="space-y-2">
            <Label>Preferred AI Provider</Label>
            <Select
              value={aiProvider}
              onValueChange={(v) =>
                setAiProviderDraft(v as "auto" | "gemini" | "openai")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">
                  Auto (Gemini if set, else OpenAI)
                </SelectItem>
                <SelectItem value="gemini">Google Gemini</SelectItem>
                <SelectItem value="openai">OpenAI</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="gemini-key">Gemini API Key</Label>
              <div className="flex items-center gap-2">
                {s.gemini_source !== "none" ? (
                  <Badge variant="secondary" className="text-[10px]">
                    {s.gemini_source === "database"
                      ? `Saved in Admin (${s.gemini_key_preview})`
                      : `From Env (${s.gemini_key_preview})`}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">
                    Not set
                  </Badge>
                )}
                {s.has_db_gemini_key && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[11px] text-destructive"
                    onClick={() =>
                      saveMutation.mutate({ clear_gemini_key: true })
                    }
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
            <Input
              id="gemini-key"
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder={
                s.has_gemini_key
                  ? "Leave blank to keep existing key"
                  : "AIza..."
              }
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="openai-key">OpenAI API Key</Label>
              <div className="flex items-center gap-2">
                {s.openai_source !== "none" ? (
                  <Badge variant="secondary" className="text-[10px]">
                    {s.openai_source === "database"
                      ? `Saved in Admin (${s.openai_key_preview})`
                      : `From Env (${s.openai_key_preview})`}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">
                    Not set
                  </Badge>
                )}
                {s.has_db_openai_key && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[11px] text-destructive"
                    onClick={() =>
                      saveMutation.mutate({ clear_openai_key: true })
                    }
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
            <Input
              id="openai-key"
              type="password"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder={
                s.has_openai_key ? "Leave blank to keep existing key" : "sk-..."
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="openai-model">OpenAI Model (optional)</Label>
            <Input
              id="openai-model"
              value={openaiModel}
              onChange={(e) => setOpenaiModelDraft(e.target.value)}
              placeholder="gpt-4o-mini"
            />
          </div>
        </CardContent>
      </Card>

      <div>
        <Button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? <Spinner className="mr-2 size-4" /> : null}
          Save Platform Settings
        </Button>
      </div>
    </form>
  );
}
