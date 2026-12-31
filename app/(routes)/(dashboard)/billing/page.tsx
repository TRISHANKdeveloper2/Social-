"use client";

import { Check } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { PLAN_CONFIG, type PlanType } from "@/lib/auth/constants";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

const PLAN_ORDER: PlanType[] = ["free", "pro", "premium"];

export default function BillingPage() {
  const { user, organization, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner />
      </div>
    );
  }

  const currentPlan: PlanType = user?.plan || "free";

  return (
    <div className="w-full max-w-6xl px-6 py-6 mx-auto">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Billing &amp; Plans</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your SaaS subscription tier and workspace limits.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {organization?.name ? (
            <Badge variant="outline">{organization.name}</Badge>
          ) : null}
          <Badge variant="secondary" className="capitalize">
            Current plan: {currentPlan}
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {PLAN_ORDER.map((planKey) => {
          const plan = PLAN_CONFIG[planKey];
          const isCurrent = currentPlan === planKey;
          return (
            <Card
              key={planKey}
              className={
                isCurrent ? "border-primary shadow-md" : "border-border"
              }
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  {isCurrent && <Badge>Current</Badge>}
                </div>
                <CardDescription>{plan.description}</CardDescription>
                <div className="pt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">/month</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {plan.features.map((feature) => (
                  <div key={feature} className="flex items-center gap-2 text-sm">
                    <Check className="size-4 text-primary shrink-0" />
                    <span>{feature}</span>
                  </div>
                ))}
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  variant={isCurrent ? "outline" : "default"}
                  disabled
                >
                  {isCurrent
                    ? "Active Plan"
                    : "Managed by Super Admin"}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        Payment gateway integration can be connected later. Right now, a Super Admin can upgrade or switch any user or organization plan directly from the Admin Panel.
      </p>
    </div>
  );
}