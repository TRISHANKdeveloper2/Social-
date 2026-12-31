"use client";

import { cn } from "@/lib/utils";

interface LogoProps {
  name?: string;
  className?: string;
  hideName?: boolean;
  size?: "sm" | "md";
}

const Logo = ({
  name = "Lemon.ai",
  className,
  hideName = false,
  size = "md",
}: LogoProps) => {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-lg bg-foreground text-background shadow-xs ring-1 ring-border/40",
          size === "sm" ? "size-7" : "size-8"
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={size === "sm" ? "size-4" : "size-[18px]"}
        >
          <rect
            x="3.5"
            y="4.5"
            width="17"
            height="15"
            rx="3.5"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M3.5 9.5H20.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M8.5 14.5L11 16.5L15.5 12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!hideName && (
        <span
          className={cn(
            "font-semibold tracking-tight text-foreground",
            size === "sm" ? "text-sm" : "text-[15px]"
          )}
        >
          {name}
        </span>
      )}
    </div>
  );
};

export default Logo;