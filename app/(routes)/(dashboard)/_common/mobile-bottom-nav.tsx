"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calendar, CreditCard, Lightbulb, Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import CreatePostDialog from "@/components/schedule/create-post-dialog";

const leftItems = [
  { label: "Schedule", href: "/schedule", icon: Calendar },
  { label: "Ideas", href: "/ideas", icon: Lightbulb },
];

const rightItems = [
  { label: "Billing", href: "/billing", icon: CreditCard },
  { label: "Settings", href: "/settings", icon: Settings },
];

export default function MobileBottomNav() {
  const pathname = usePathname();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-3 bottom-3 z-40 rounded-2xl liquid-glass-strong border md:hidden pb-safe shadow-xl shadow-black/10"
      >
        <div className="grid h-16 grid-cols-5 items-center px-1">
          {leftItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon className="size-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              aria-label="Create new post"
              className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md shadow-primary/25 transition-transform active:scale-95"
            >
              <Plus className="size-5" />
            </button>
          </div>

          {rightItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon className="size-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <CreatePostDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
