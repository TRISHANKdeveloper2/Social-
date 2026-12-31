"use client";

import { Suspense, useState } from "react";
import { useQueryState } from "nuqs";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarIcon,
  CheckCircle2,
  Clock,
  FileEdit,
  LayoutList,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import ListView from "@/components/schedule/list-view";
import CalendarView from "@/components/schedule/calendar-view";
import CreatePostDialog from "@/components/schedule/create-post-dialog";

type ViewType = "calendar" | "list";

const SchedulePageContent = () => {
  const [activeView, setActiveView] = useQueryState("view", {
    defaultValue: "calendar",
  });
  const [selectedStatus, setStatus] = useQueryState("status", {
    defaultValue: "",
  });
  const [createPostModalOpen, setCreatePostModalOpen] = useState(false);

  const { data: totals } = useQuery({
    queryKey: ["posts", "totals", []],
    queryFn: async () => {
      const res = await fetch("/api/post/totals");
      if (!res.ok) return null;
      return res.json();
    },
  });

  const kpis = [
    {
      key: "draft",
      label: "Drafts",
      value: totals?.totalDrafts ?? 0,
      icon: FileEdit,
      dot: "bg-slate-400",
    },
    {
      key: "queue",
      label: "Queued",
      value: totals?.totalQueue ?? 0,
      icon: Clock,
      dot: "bg-primary",
    },
    {
      key: "published",
      label: "Published",
      value: totals?.totalPublished ?? 0,
      icon: CheckCircle2,
      dot: "bg-emerald-500",
    },
    {
      key: "failed",
      label: "Failed",
      value: totals?.totalFailed ?? 0,
      icon: AlertCircle,
      dot: "bg-destructive",
    },
  ];

  const handleKpiClick = (statusKey: string) => {
    setStatus(statusKey);
    setActiveView("list");
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Page Top Header + KPI Strip */}
      <div className="border-b border-border px-4 py-4 sm:px-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              Content Schedule
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Manage drafts, upcoming queue, and published posts across all channels.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
              {(
                [
                  { id: "calendar", label: "Calendar", icon: CalendarIcon },
                  { id: "list", label: "List", icon: LayoutList },
                ] as const
              ).map((item) => {
                const isActive =
                  item.id === "list"
                    ? activeView === "list"
                    : activeView !== "list";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setStatus(null);
                      setActiveView(item.id as ViewType);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
                      isActive
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <item.icon className="size-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <Button
              size="sm"
              className="h-8 gap-1.5 sm:hidden"
              onClick={() => setCreatePostModalOpen(true)}
            >
              <Plus className="size-3.5" />
              <span>Add</span>
            </Button>
          </div>
        </div>

        {/* Clickable KPI Status Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {kpis.map((kpi) => {
            const isSelected = activeView === "list" && selectedStatus === kpi.key;
            return (
              <button
                key={kpi.key}
                type="button"
                onClick={() => handleKpiClick(kpi.key)}
                className={cn(
                  "flex items-center justify-between rounded-xl border bg-card px-3.5 py-3 text-left transition-all hover:border-foreground/20",
                  isSelected
                    ? "border-primary ring-1 ring-primary/20 bg-primary/[0.03]"
                    : "border-border"
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={cn("size-1.5 rounded-full shrink-0", kpi.dot)} />
                    <span className="truncate">{kpi.label}</span>
                  </div>
                  <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-foreground">
                    {kpi.value}
                  </p>
                </div>
                <kpi.icon className="size-4 text-muted-foreground/70 shrink-0 hidden sm:block" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        {activeView === "list" ? (
          <ListView setCreatePostModalOpen={setCreatePostModalOpen} />
        ) : (
          <CalendarView />
        )}
      </div>

      <CreatePostDialog
        open={createPostModalOpen}
        onOpenChange={setCreatePostModalOpen}
      />
    </div>
  );
};

const SchedulePage = () => {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">Loading schedule...</div>
      }
    >
      <NuqsAdapter>
        <SchedulePageContent />
      </NuqsAdapter>
    </Suspense>
  );
};

export default SchedulePage;