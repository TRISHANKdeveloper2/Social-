"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Layers, Laptop, Moon, Palette, Sun, User } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/components/auth-provider";
import { formatRoleLabel } from "@/components/user-menu";
import ChannelsTab from "@/components/settings/channels-tab";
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
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const themeOptions = [
  { id: "light", label: "Light", desc: "Bright and clean workspace", icon: Sun },
  { id: "dark", label: "Dark", desc: "Low-glare obsidian mode", icon: Moon },
  { id: "system", label: "System", desc: "Match your device setting", icon: Laptop },
] as const;

export default function SettingsPage() {
  const { user, organization, setSessionUser } = useAuth();
  const { theme, setTheme } = useTheme();

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const name = nameDraft ?? user?.name ?? "";
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload: Record<string, string> = {};
      if (name.trim()) payload.name = name.trim();
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update profile");
        return;
      }
      setSessionUser(data.user);
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Profile updated successfully");
    } catch {
      toast.error("Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-6 sm:px-6">
      <div className="mb-6">
        <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          Settings
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, connected social channels, and theme preferences.
        </p>
      </div>

      <Tabs defaultValue="channels" className="grid gap-6 md:grid-cols-[200px_minmax(0,1fr)] items-start">
        <div className="overflow-x-auto scrollbar-thin -mx-4 px-4 md:mx-0 md:px-0">
          <TabsList className="flex h-auto w-max flex-row md:w-full md:flex-col md:items-stretch gap-1 bg-muted/50 p-1 rounded-xl">
            <TabsTrigger
              value="channels"
              className="justify-start gap-2 rounded-lg px-3 py-2 text-sm data-[state=active]:bg-background data-[state=active]:shadow-xs"
            >
              <Layers className="size-4" />
              <span>Channels</span>
            </TabsTrigger>
            <TabsTrigger
              value="profile"
              className="justify-start gap-2 rounded-lg px-3 py-2 text-sm data-[state=active]:bg-background data-[state=active]:shadow-xs"
            >
              <User className="size-4" />
              <span>Profile</span>
            </TabsTrigger>
            <TabsTrigger
              value="appearance"
              className="justify-start gap-2 rounded-lg px-3 py-2 text-sm data-[state=active]:bg-background data-[state=active]:shadow-xs"
            >
              <Palette className="size-4" />
              <span>Appearance</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="min-w-0">
          <TabsContent value="channels" className="mt-0">
            <ChannelsTab />
          </TabsContent>

          <TabsContent value="profile" className="mt-0">
            <Card>
              <CardHeader>
                <CardTitle>Your Profile</CardTitle>
                <CardDescription>
                  Manage your account details and password.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border p-4 bg-muted/25">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-lg">
                    {user?.name?.charAt(0).toUpperCase() || "U"}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <p className="font-medium truncate">{user?.name || "Loading..."}</p>
                    <p className="text-sm text-muted-foreground truncate">{user?.email}</p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <Badge variant="secondary" className="text-[11px]">
                        {formatRoleLabel(user?.role)}
                      </Badge>
                      <Badge variant="outline" className="capitalize text-[11px]">
                        {user?.plan || "free"} plan
                      </Badge>
                      {organization?.name && (
                        <Badge variant="outline" className="text-[11px]">
                          {organization.name}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4 max-w-lg">
                  <div className="space-y-2">
                    <Label htmlFor="profile-name">Full Name</Label>
                    <Input
                      id="profile-name"
                      value={name}
                      onChange={(e) => setNameDraft(e.target.value)}
                      required
                    />
                  </div>
                  <div className="pt-4 border-t border-border space-y-4">
                    <p className="text-sm font-medium">Change Password (optional)</p>
                    <div className="space-y-2">
                      <Label htmlFor="current-password">Current Password</Label>
                      <Input
                        id="current-password"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-password">New Password</Label>
                      <Input
                        id="new-password"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                      />
                    </div>
                  </div>
                  <Button type="submit" disabled={isSaving}>
                    {isSaving ? <Spinner className="mr-2 size-4" /> : null}
                    Save Changes
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="appearance" className="mt-0">
            <Card>
              <CardHeader>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>
                  Choose how Lemon.ai looks across your devices.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-3">
                  {themeOptions.map((opt) => {
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTheme(opt.id)}
                        className={cn(
                          "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all cursor-pointer hover:border-foreground/25",
                          active
                            ? "border-primary bg-primary/[0.04] ring-1 ring-primary/20"
                            : "border-border bg-card"
                        )}
                      >
                        <div
                          className={cn(
                            "flex size-9 items-center justify-center rounded-lg border",
                            active
                              ? "border-primary/30 bg-primary text-primary-foreground"
                              : "border-border bg-muted text-foreground"
                          )}
                        >
                          <opt.icon className="size-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{opt.label}</p>
                          <p className="text-xs text-muted-foreground">{opt.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}