"use client";

import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";

interface ChannelOption {
  id: string;
  type: string;
  name: string;
  color: string;
  is_enabled: boolean;
}

interface ChannelAccessSelectorProps {
  /**
   * `null` means ALL enabled platforms are allowed (or inherit org when mode="user").
   * `string[]` means only the listed platform types are allowed.
   */
  value: string[] | null;
  onChange: (next: string[] | null) => void;
  allLabel?: string;
  allDescription?: string;
}

export function formatAllowedChannelsSummary(
  allowed?: string[] | null,
  inherited?: string[] | null
): { label: string; variant: "secondary" | "outline" | "default" } {
  if (Array.isArray(allowed)) {
    if (allowed.length === 0) {
      return { label: "None (0)", variant: "outline" };
    }
    if (allowed.length <= 2) {
      return { label: allowed.join(", "), variant: "secondary" };
    }
    return { label: `${allowed.length} platforms`, variant: "secondary" };
  }
  if (Array.isArray(inherited)) {
    if (inherited.length === 0) {
      return { label: "Inherited (0)", variant: "outline" };
    }
    return {
      label: `Org (${inherited.length})`,
      variant: "outline",
    };
  }
  return { label: "All Platforms", variant: "outline" };
}

export default function ChannelAccessSelector({
  value,
  onChange,
  allLabel = "Allow all enabled platforms",
  allDescription = "Turn off to restrict this account to specific platforms only.",
}: ChannelAccessSelectorProps) {
  const { data, isPending } = useQuery({
    queryKey: ["admin-channels"],
    queryFn: async () => {
      const res = await fetch("/api/admin/channels");
      if (!res.ok) throw new Error("Failed to load channels");
      return res.json() as Promise<{ channels: ChannelOption[] }>;
    },
  });

  const channels = data?.channels ?? [];
  const allowAll = value === null;
  const selectedSet = new Set((value ?? []).map((c) => c.toUpperCase()));

  const toggleAll = (checked: boolean) => {
    if (checked) {
      onChange(null);
    } else {
      onChange(channels.filter((c) => c.is_enabled).map((c) => c.type));
    }
  };

  const toggleChannel = (type: string) => {
    const next = new Set(selectedSet);
    if (next.has(type)) {
      next.delete(type);
    } else {
      next.add(type);
    }
    onChange(Array.from(next));
  };

  return (
    <div className="space-y-3 rounded-lg border p-3 bg-muted/20">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <Label className="text-sm">{allLabel}</Label>
          <p className="text-xs text-muted-foreground">{allDescription}</p>
        </div>
        <Switch checked={allowAll} onCheckedChange={toggleAll} />
      </div>

      {!allowAll && (
        <div className="pt-2 border-t space-y-2">
          {isPending ? (
            <div className="flex justify-center py-3">
              <Spinner className="size-4" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {channels.map((ch) => {
                const isSelected = selectedSet.has(ch.type.toUpperCase());
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleChannel(ch.type.toUpperCase())}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors",
                      isSelected
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                    )}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="size-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: ch.color }}
                      />
                      <span className="truncate font-medium">{ch.name}</span>
                    </span>
                    {isSelected && (
                      <Check className="size-3.5 text-primary shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex items-center justify-between pt-1">
            <Badge variant="outline" className="text-[10px]">
              {selectedSet.size} selected
            </Badge>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                className="underline text-muted-foreground hover:text-foreground"
                onClick={() =>
                  onChange(channels.map((c) => c.type.toUpperCase()))
                }
              >
                Select all
              </button>
              <button
                type="button"
                className="underline text-muted-foreground hover:text-foreground"
                onClick={() => onChange([])}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
