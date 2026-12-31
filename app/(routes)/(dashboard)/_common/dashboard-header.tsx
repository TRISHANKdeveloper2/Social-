"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  CreditCard,
  Lightbulb,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/dark-mode-toggle";
import UserMenu from "@/components/user-menu";
import CreatePostDialog from "@/components/schedule/create-post-dialog";
import { useAuth } from "@/components/auth-provider";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";

const routeMeta: Record<string, { title: string; subtitle: string }> = {
  "/schedule": {
    title: "Schedule",
    subtitle: "Plan, queue, and track posts",
  },
  "/ideas": {
    title: "Ideas Board",
    subtitle: "Organize drafts & inspiration",
  },
  "/billing": {
    title: "Billing & Plans",
    subtitle: "Subscription and limits",
  },
  "/settings": {
    title: "Settings",
    subtitle: "Profile, channels & appearance",
  },
  "/admin": {
    title: "Admin Console",
    subtitle: "Users, orgs & platforms",
  },
};

export default function DashboardHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { setTheme } = useTheme();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  const [commandOpen, setCommandOpen] = useState(false);
  const [createPostOpen, setCreatePostOpen] = useState(false);

  const meta = pathname.startsWith("/admin/users/")
    ? {
        title: "Edit User",
        subtitle: "Manage profile, role, plan & permissions",
      }
    : (routeMeta[pathname] ?? {
        title: "Workspace",
        subtitle: "Lemon.ai",
      });

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const navigate = (href: string) => {
    setCommandOpen(false);
    router.push(href);
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/50 dark:border-white/10 liquid-glass-strong px-3 sm:px-5">
        {/* Left: Sidebar trigger + Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <SidebarTrigger className="size-8 shrink-0" />
          <Separator orientation="vertical" className="h-4 hidden sm:block" />
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="truncate text-sm font-semibold text-foreground sm:text-[15px]">
              {meta.title}
            </h1>
            <span className="hidden lg:inline text-xs text-muted-foreground truncate">
              {meta.subtitle}
            </span>
          </div>
        </div>

        {/* Right: Search, Theme, Quick Add, Mobile Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCommandOpen(true)}
            className="h-8 gap-2 px-2.5 text-muted-foreground hover:text-foreground sm:w-44 lg:w-56 justify-between font-normal bg-muted/40 border-border/80"
            aria-label="Open command palette"
          >
            <span className="inline-flex items-center gap-2 text-xs">
              <Search className="size-3.5 shrink-0" />
              <span className="hidden sm:inline">Search...</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ⌘K
            </kbd>
          </Button>

          <ModeToggle />

          <Button
            size="sm"
            onClick={() => setCreatePostOpen(true)}
            className="hidden sm:inline-flex h-8 gap-1.5 px-3"
          >
            <Plus className="size-3.5" />
            <span>New Post</span>
          </Button>

          <div className="md:hidden pl-0.5">
            <UserMenu size="sm" />
          </div>
        </div>
      </header>

      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <CommandInput placeholder="Search pages or actions..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Quick Actions">
            <CommandItem
              onSelect={() => {
                setCommandOpen(false);
                setCreatePostOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              <span>Create New Post</span>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Navigation">
            <CommandItem onSelect={() => navigate("/schedule")}>
              <Calendar className="mr-2 size-4" />
              <span>Schedule</span>
            </CommandItem>
            <CommandItem onSelect={() => navigate("/ideas")}>
              <Lightbulb className="mr-2 size-4" />
              <span>Ideas Board</span>
            </CommandItem>
            <CommandItem onSelect={() => navigate("/billing")}>
              <CreditCard className="mr-2 size-4" />
              <span>Billing &amp; Plans</span>
            </CommandItem>
            <CommandItem onSelect={() => navigate("/settings")}>
              <Settings className="mr-2 size-4" />
              <span>Settings</span>
            </CommandItem>
            {isAdmin && (
              <CommandItem onSelect={() => navigate("/admin")}>
                <ShieldCheck className="mr-2 size-4" />
                <span>Admin Panel</span>
              </CommandItem>
            )}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Appearance">
            <CommandItem
              onSelect={() => {
                setTheme("light");
                setCommandOpen(false);
              }}
            >
              <Sun className="mr-2 size-4" />
              <span>Switch to Light Mode</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setTheme("dark");
                setCommandOpen(false);
              }}
            >
              <Moon className="mr-2 size-4" />
              <span>Switch to Dark Mode</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>

      <CreatePostDialog open={createPostOpen} onOpenChange={setCreatePostOpen} />
    </>
  );
}
