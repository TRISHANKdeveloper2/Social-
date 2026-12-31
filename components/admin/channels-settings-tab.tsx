"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, KeyRound, Trash2 } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

interface AdminChannelRow {
  id: string;
  type: string;
  name: string;
  color: string;
  character_limit: number;
  is_enabled: boolean;
  configured: boolean;
  config_source: "database" | "env" | "direct" | "none";
  missing_keys: string[];
  has_client_id: boolean;
  has_client_secret: boolean;
  has_db_credentials: boolean;
  client_id_preview: string | null;
  oauth_auth_url: string | null;
  oauth_token_url: string | null;
  oauth_profile_url: string | null;
  oauth_scopes: string | null;
  default_auth_url: string | null;
  default_token_url: string | null;
  default_profile_url: string | null;
  default_scopes: string | null;
  portal_url: string | null;
}

export default function ChannelsSettingsTab() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminChannelRow | null>(null);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [authUrl, setAuthUrl] = useState("");
  const [tokenUrl, setTokenUrl] = useState("");
  const [profileUrl, setProfileUrl] = useState("");
  const [scopes, setScopes] = useState("");
  const [charLimit, setCharLimit] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const { data, isPending } = useQuery({
    queryKey: ["admin-channels"],
    queryFn: async () => {
      const res = await fetch("/api/admin/channels");
      if (!res.ok) throw new Error("Failed to load channels");
      return res.json() as Promise<{
        callbackUrl: string;
        channels: AdminChannelRow[];
      }>;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch("/api/admin/channels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update channel");
      return json;
    },
    onSuccess: (_res, vars) => {
      toast.success(
        vars.clear_credentials
          ? "Saved OAuth credentials cleared"
          : "Channel settings saved"
      );
      queryClient.invalidateQueries({ queryKey: ["admin-channels"] });
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      if (!("is_enabled" in vars) || Object.keys(vars).length > 2) {
        setEditing(null);
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const openEditor = (channel: AdminChannelRow) => {
    setEditing(channel);
    setClientId("");
    setClientSecret("");
    setAuthUrl(channel.oauth_auth_url || "");
    setTokenUrl(channel.oauth_token_url || "");
    setProfileUrl(channel.oauth_profile_url || "");
    setScopes(channel.oauth_scopes || "");
    setCharLimit(String(channel.character_limit));
    setShowAdvanced(
      Boolean(
        channel.oauth_auth_url ||
          channel.oauth_token_url ||
          channel.oauth_profile_url ||
          channel.oauth_scopes
      )
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload: Record<string, unknown> = {
      id: editing.id,
      character_limit: Number(charLimit) || editing.character_limit,
      oauth_auth_url: authUrl.trim() || null,
      oauth_token_url: tokenUrl.trim() || null,
      oauth_profile_url: profileUrl.trim() || null,
      oauth_scopes: scopes.trim() || null,
    };
    if (clientId.trim()) payload.oauth_client_id = clientId.trim();
    if (clientSecret.trim()) payload.oauth_client_secret = clientSecret.trim();
    updateMutation.mutate(payload);
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Callback URL copied");
    } catch {
      toast.error("Could not copy URL");
    }
  };

  const callbackUrl = data?.callbackUrl || "";

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Channel Platforms &amp; OAuth Credentials</CardTitle>
          <CardDescription>
            Enable/disable platforms and save real OAuth Client ID &amp; Secret
            directly from here (encrypted with AES-256-GCM in MongoDB).
          </CardDescription>
          {callbackUrl && (
            <div className="mt-3 rounded-lg border bg-muted/40 p-3 text-xs space-y-1.5">
              <p className="font-medium text-foreground">
                OAuth Redirect / Callback URL (paste in every Developer App)
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-background px-2 py-1 border">
                  {callbackUrl}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText(callbackUrl)}
                  className="h-7 gap-1"
                >
                  <Copy className="size-3" />
                  Copy
                </Button>
              </div>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {isPending ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : (
            (data?.channels ?? []).map((channel) => {
              const isBluesky = channel.type === "BLUESKY";
              return (
                <div
                  key={channel.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="size-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: channel.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-sm">{channel.name}</p>
                        {channel.config_source === "database" && (
                          <Badge className="text-[10px] py-0 px-1.5 bg-emerald-600 hover:bg-emerald-600">
                            Ready (Admin Panel)
                          </Badge>
                        )}
                        {channel.config_source === "env" && (
                          <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                            Ready (Env Var)
                          </Badge>
                        )}
                        {channel.config_source === "direct" && (
                          <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                            App Password Ready
                          </Badge>
                        )}
                        {channel.config_source === "none" && (
                          <Badge
                            variant="outline"
                            className="text-[10px] py-0 px-1.5 text-amber-700 border-amber-300 dark:text-amber-300"
                          >
                            Not Configured
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {channel.type} · Limit {channel.character_limit} chars
                        {channel.client_id_preview
                          ? ` · Client ID: ${channel.client_id_preview}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {!isBluesky && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        onClick={() => openEditor(channel)}
                      >
                        <KeyRound className="size-3.5" />
                        Configure OAuth
                      </Button>
                    )}
                    <Switch
                      checked={channel.is_enabled}
                      onCheckedChange={(checked) =>
                        updateMutation.mutate({
                          id: channel.id,
                          is_enabled: checked,
                        })
                      }
                    />
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configure {editing?.name} OAuth</DialogTitle>
            <DialogDescription>
              Credentials are stored encrypted in MongoDB and override Render
              environment variables automatically.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSave} className="space-y-4">
              {editing.portal_url && (
                <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-xs">
                  <span>Need keys? Create an app on the Developer Portal</span>
                  <a
                    href={editing.portal_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4"
                  >
                    Open Portal
                    <ExternalLink className="size-3" />
                  </a>
                </div>
              )}

              {callbackUrl && (
                <div className="space-y-1">
                  <Label className="text-xs">Callback URL</Label>
                  <div className="flex items-center gap-2">
                    <Input value={callbackUrl} readOnly className="text-xs" />
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      onClick={() => copyText(callbackUrl)}
                    >
                      <Copy className="size-3.5" />
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="oauth-client-id">
                  Client ID{" "}
                  {editing.has_client_id && editing.client_id_preview ? (
                    <span className="text-xs text-muted-foreground font-normal">
                      (saved: {editing.client_id_preview})
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="oauth-client-id"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder={
                    editing.has_client_id
                      ? "Leave blank to keep existing Client ID"
                      : `Paste ${editing.type}_CLIENT_ID`
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="oauth-client-secret">
                  Client Secret{" "}
                  {editing.has_client_secret ? (
                    <span className="text-xs text-emerald-600 font-normal">
                      (saved securely)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="oauth-client-secret"
                  type="password"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder={
                    editing.has_client_secret
                      ? "Leave blank to keep existing Client Secret"
                      : `Paste ${editing.type}_CLIENT_SECRET`
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="oauth-char-limit">Character Limit</Label>
                <Input
                  id="oauth-char-limit"
                  type="number"
                  min={10}
                  max={100000}
                  value={charLimit}
                  onChange={(e) => setCharLimit(e.target.value)}
                />
              </div>

              <div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-0 text-xs"
                  onClick={() => setShowAdvanced((v) => !v)}
                >
                  {showAdvanced
                    ? "Hide advanced URL & scope overrides"
                    : "Show advanced URL & scope overrides (optional)"}
                </Button>
                {showAdvanced && (
                  <div className="mt-2 space-y-3 rounded-lg border p-3 bg-muted/20">
                    <div className="space-y-1">
                      <Label className="text-xs">Auth URL override</Label>
                      <Input
                        value={authUrl}
                        onChange={(e) => setAuthUrl(e.target.value)}
                        placeholder={editing.default_auth_url || "https://..."}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Token URL override</Label>
                      <Input
                        value={tokenUrl}
                        onChange={(e) => setTokenUrl(e.target.value)}
                        placeholder={editing.default_token_url || "https://..."}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Profile URL override</Label>
                      <Input
                        value={profileUrl}
                        onChange={(e) => setProfileUrl(e.target.value)}
                        placeholder={editing.default_profile_url || "https://..."}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Scopes override (comma-separated)</Label>
                      <Input
                        value={scopes}
                        onChange={(e) => setScopes(e.target.value)}
                        placeholder={editing.default_scopes || "scope1,scope2"}
                      />
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="flex-wrap gap-2 sm:justify-between">
                {editing.has_db_credentials ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="gap-1"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        id: editing.id,
                        clear_credentials: true,
                      })
                    }
                  >
                    <Trash2 className="size-3.5" />
                    Clear Saved Keys
                  </Button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditing(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? (
                      <Spinner className="mr-2 size-4" />
                    ) : null}
                    Save Credentials
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
