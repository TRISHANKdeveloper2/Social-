"use client";

import { Check, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/auth-provider";
import { PLAN_CONFIG, type PlanType } from "@/lib/auth/constants";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const PLAN_ORDER: PlanType[] = ["free", "pro", "premium"];

export default function BillingPage() {
  const { user, organization, isLoading } = useAuth();

  const { data: channelsData } = useQuery({
    queryKey: ["channels"],
    queryFn: async () => {
      const res = await fetch("/api/channel");
      if (!res.ok) return null;
      return res.json();
    },
  });

  const { data: workspacesData } = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const res = await fetch("/api/workspaces");
      if (!res.ok) return null;
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner />
      </div>
    );
  }

  const currentPlan: PlanType = user?.plan || "free";
  const planMeta = PLAN_CONFIG[currentPlan];
  const connectedChannels = channelsData?.connectedCount ?? 0;
  const maxChannels = planMeta.maxChannels;
  const channelPct =
    maxChannels > 0 ? Math.min(100, Math.round((connectedChannels / maxChannels) * 100)) : 25;

  const wsCount = workspacesData?.count ?? 1;
  const maxWs = workspacesData?.maxWorkspaces ?? 1;
  const wsPct = maxWs > 0 ? Math.min(100, Math.round((wsCount / maxWs) * 100)) : 20;

  return (
    <div className="w-full max-w-6xl px-4 py-6 sm:px-6 mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Billing &amp; Plans
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your workspace usage and compare available subscription tiers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {organization?.name ? (
            <Badge variant="outline" className="text-xs">{organization.name}</Badge>
          ) : null}
          <Badge variant="secondary" className="capitalize text-xs font-medium">
            Active: {currentPlan}
          </Badge>
        </div>
      </div>

      {/* Usage Meters */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="py-4 gap-3 liquid-glass-card border-0">
          <CardContent className="px-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Layers className="size-3.5 text-primary" />
                Connected Channels
              </span>
              <span className="font-mono tabular-nums">
                {connectedChannels} / {maxChannels === -1 ? "∞" : maxChannels}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${channelPct}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="py-4 gap-3 liquid-glass-card border-0">
          <CardContent className="px-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <ShieldCheck className="size-3.5 text-primary" />
                Workspaces Used
              </span>
              <span className="font-mono tabular-nums">
                {wsCount} / {maxWs === -1 ? "∞" : maxWs}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${wsPct}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="py-4 gap-3 sm:col-span-2 lg:col-span-1 liquid-glass-card border-0">
          <CardContent className="px-4 flex items-center justify-between h-full">
            <div className="space-y-0.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Sparkles className="size-3.5 text-primary" />
                AI Features
              </p>
              <p className="text-xs text-muted-foreground">
                {planMeta.aiEnabled ? "Enabled on your plan" : "Upgrade to Pro to unlock"}
              </p>
            </div>
            <Badge variant={planMeta.aiEnabled ? "default" : "outline"} className="text-[11px] rounded-full">
              {planMeta.aiEnabled ? "Active" : "Locked"}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Plans Grid */}
      <div className="grid gap-5 md:grid-cols-3">
        {PLAN_ORDER.map((planKey) => {
          const plan = PLAN_CONFIG[planKey];
          const isCurrent = currentPlan === planKey;
          const isPopular = planKey === "pro";

          return (
            <Card
              key={planKey}
              className={cn(
                "flex flex-col rounded-3xl liquid-glass-card border-0",
                isCurrent
                  ? "ring-2 ring-primary/40"
                  : isPopular
                    ? "ring-1 ring-foreground/20"
                    : ""
              )}
            >
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  {isCurrent ? (
                    <Badge className="text-[11px]">Current</Badge>
                  ) : isPopular ? (
                    <Badge variant="secondary" className="text-[11px]">
                      Popular
                    </Badge>
                  ) : null}
                </div>
                <CardDescription>{plan.description}</CardDescription>
                <div className="pt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold tracking-tight font-mono text-foreground">
                    {plan.price}
                  </span>
                  <span className="text-sm text-muted-foreground">/month</span>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2.5 border-t border-border pt-5">
                {plan.features.map((feature) => (
                  <div key={feature} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 size-4 text-primary shrink-0" />
                    <span>{feature}</span>
                  </div>
                ))}
              </CardContent>
              <CardFooter className="pt-2">
                <Button
                  className="w-full"
                  variant={isCurrent ? "outline" : "default"}
                  disabled
                >
                  {isCurrent ? "Active Plan" : "Managed by Super Admin"}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed rounded-xl border border-border bg-muted/30 px-4 py-3">
        Payment gateway checkout can be connected when ready. Right now, a Super Admin can upgrade or switch any user or organization plan directly from the Admin Panel.
      </p>
    </div>
  );
}