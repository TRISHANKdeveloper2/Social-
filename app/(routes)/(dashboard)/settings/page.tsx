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
import { cn } from "@/lib/utils";

type SettingsSection = "channels" | "profile" | "appearance";

const navItems: {
  id: SettingsSection;
  label: string;
  description: string;
  icon: typeof Layers;
}[] = [
  {
    id: "channels",
    label: "Channels",
    description: "Connect social accounts",
    icon: Layers,
  },
  {
    id: "profile",
    label: "Profile",
    description: "Account & password",
    icon: User,
  },
  {
    id: "appearance",
    label: "Appearance",
    description: "Light, dark or system",
    icon: Palette,
  },
];

const themeOptions = [
  { id: "light", label: "Light", desc: "Bright and clean workspace", icon: Sun },
  { id: "dark", label: "Dark", desc: "Low-glare obsidian mode", icon: Moon },
  { id: "system", label: "System", desc: "Match your device setting", icon: Laptop },
] as const;

export default function SettingsPage() {
  const { user, organization, setSessionUser } = useAuth();
  const { theme, setTheme } = useTheme();

  const [activeSection, setActiveSection] = useState<SettingsSection>("channels");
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
    <div className="w-full max-w-5xl mx-auto px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 sm:mb-8">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Settings
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, connected social channels, and theme preferences.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-[228px_minmax(0,1fr)] items-start">
        {/* Clean Responsive Navigation (No Crushed Tabs / No Scrollbar) */}
        <nav
          aria-label="Settings sections"
          className="flex flex-row gap-1.5 overflow-x-auto scrollbar-thin rounded-2xl liquid-glass p-1.5 md:flex-col md:overflow-visible md:p-2 md:sticky md:top-20"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-all cursor-pointer shrink-0 md:w-full",
                  isActive
                    ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                    : "text-muted-foreground hover:bg-background/55 hover:text-foreground"
                )}
              >
                <div
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/80 text-muted-foreground"
                  )}
                >
                  <item.icon className="size-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-tight whitespace-nowrap">
                    {item.label}
                  </div>
                  <div className="hidden md:block text-[11px] text-muted-foreground truncate mt-0.5">
                    {item.description}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Main Settings Panel */}
        <div className="min-w-0">
          {activeSection === "channels" && <ChannelsTab />}

          {activeSection === "profile" && (
            <Card className="liquid-glass-card border-0 rounded-2xl">
              <CardHeader>
                <CardTitle>Your Profile</CardTitle>
                <CardDescription>
                  Manage your account details and password.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border/70 p-4 bg-background/60">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary font-semibold text-lg">
                    {user?.name?.charAt(0).toUpperCase() || "U"}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold truncate">{user?.name || "Loading..."}</p>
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
                      className="bg-background/80"
                      required
                    />
                  </div>
                  <div className="pt-4 border-t border-border/60 space-y-4">
                    <p className="text-sm font-medium">Change Password (optional)</p>
                    <div className="space-y-2">
                      <Label htmlFor="current-password">Current Password</Label>
                      <Input
                        id="current-password"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        className="bg-background/80"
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
                        className="bg-background/80"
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
          )}

          {activeSection === "appearance" && (
            <Card className="liquid-glass-card border-0 rounded-2xl">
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
                          "flex flex-col items-start gap-2.5 rounded-xl border p-4 text-left transition-all cursor-pointer",
                          active
                            ? "border-primary bg-primary/[0.06] ring-1 ring-primary/25 shadow-xs"
                            : "border-border/80 bg-background/60 hover:border-foreground/25"
                        )}
                      >
                        <div
                          className={cn(
                            "flex size-9 items-center justify-center rounded-lg",
                            active
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-foreground"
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
          )}
        </div>
      </div>
    </div>
  );
}