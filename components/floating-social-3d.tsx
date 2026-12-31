"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ChannelTypeEnum, getChannelIcon } from "@/constants/channels";
import { cn } from "@/lib/utils";

type Variant = "hero" | "auth" | "dashboard";

interface FloatingTile {
  id: string;
  type: ChannelTypeEnum;
  bg: string;
  edge: string;
  glow: string;
  pos: string;
  size: string;
  iconSize: string;
  anim: "icon-3d-float-a" | "icon-3d-float-b" | "icon-3d-float-c";
  delay: string;
  duration: string;
  depth: number;
  mobileVisible?: boolean;
}

const heroTiles: FloatingTile[] = [
  {
    id: "ig-hero",
    type: ChannelTypeEnum.INSTAGRAM,
    bg: "linear-gradient(135deg, #feda75 0%, #fa7e1e 28%, #d62976 62%, #962fbf 85%, #4f5bd5 100%)",
    edge: "#9b1c5a",
    glow: "rgba(214, 41, 118, 0.38)",
    pos: "left-[4%] sm:left-[4%] lg:left-[6%] top-[18px] sm:top-[14%]",
    size: "size-11 sm:size-20 lg:size-24",
    iconSize: "size-5 sm:size-10 lg:size-12",
    anim: "icon-3d-float-a",
    delay: "0s",
    duration: "9s",
    depth: 26,
    mobileVisible: true,
  },
  {
    id: "yt-hero",
    type: ChannelTypeEnum.YOUTUBE,
    bg: "linear-gradient(145deg, #ff3d3d 0%, #e60000 60%, #b30000 100%)",
    edge: "#850000",
    glow: "rgba(255, 0, 0, 0.32)",
    pos: "right-[4%] sm:right-[5%] lg:right-[7%] top-[22px] sm:top-[12%]",
    size: "size-10 sm:size-16 lg:size-20",
    iconSize: "size-5 sm:size-8 lg:size-10",
    anim: "icon-3d-float-b",
    delay: "-2.2s",
    duration: "10.5s",
    depth: 30,
    mobileVisible: true,
  },
  {
    id: "li-hero",
    type: ChannelTypeEnum.LINKEDIN,
    bg: "linear-gradient(145deg, #3291e6 0%, #0a66c2 60%, #004182 100%)",
    edge: "#00356b",
    glow: "rgba(10, 102, 194, 0.34)",
    pos: "left-[1.5%] lg:left-[2.5%] top-[40%]",
    size: "size-14 lg:size-[74px]",
    iconSize: "size-7 lg:size-9",
    anim: "icon-3d-float-c",
    delay: "-3.4s",
    duration: "11.5s",
    depth: 18,
    mobileVisible: false,
  },
  {
    id: "x-hero",
    type: ChannelTypeEnum.TWITTER,
    bg: "linear-gradient(145deg, #343844 0%, #15171e 55%, #090a0e 100%)",
    edge: "#050608",
    glow: "rgba(15, 23, 42, 0.36)",
    pos: "right-[1.5%] lg:right-[2.5%] top-[38%]",
    size: "size-14 sm:size-16 lg:size-[76px]",
    iconSize: "size-7 sm:size-8 lg:size-9",
    anim: "icon-3d-float-a",
    delay: "-1.5s",
    duration: "10s",
    depth: 22,
    mobileVisible: false,
  },
  {
    id: "bs-hero",
    type: ChannelTypeEnum.BLUESKY,
    bg: "linear-gradient(145deg, #4cb4ff 0%, #1185fe 58%, #025fc2 100%)",
    edge: "#024c9e",
    glow: "rgba(17, 133, 254, 0.35)",
    pos: "left-[1.5%] lg:left-[2%] bottom-[12%]",
    size: "size-12 sm:size-14 lg:size-[66px]",
    iconSize: "size-6 sm:size-7 lg:size-8",
    anim: "icon-3d-float-b",
    delay: "-4.1s",
    duration: "12s",
    depth: 20,
    mobileVisible: false,
  },
  {
    id: "th-hero",
    type: ChannelTypeEnum.THREADS,
    bg: "linear-gradient(145deg, #464a56 0%, #1a1d24 60%, #0d0e12 100%)",
    edge: "#050608",
    glow: "rgba(15, 23, 42, 0.3)",
    pos: "right-[1.5%] lg:right-[2%] bottom-[14%]",
    size: "size-12 sm:size-14 lg:size-[62px]",
    iconSize: "size-6 sm:size-7 lg:size-7",
    anim: "icon-3d-float-c",
    delay: "-2.7s",
    duration: "9.5s",
    depth: 16,
    mobileVisible: false,
  },
  {
    id: "fb-hero",
    type: ChannelTypeEnum.FACEBOOK,
    bg: "linear-gradient(145deg, #4d97ff 0%, #1877f2 60%, #0c53b8 100%)",
    edge: "#093e8a",
    glow: "rgba(24, 119, 242, 0.32)",
    pos: "left-[16%] top-[24%]",
    size: "size-12 lg:size-14",
    iconSize: "size-6 lg:size-7",
    anim: "icon-3d-float-b",
    delay: "-5s",
    duration: "13s",
    depth: 14,
    mobileVisible: false,
  },
];

const authTiles: FloatingTile[] = [
  {
    id: "ig-auth",
    type: ChannelTypeEnum.INSTAGRAM,
    bg: "linear-gradient(135deg, #feda75 0%, #fa7e1e 28%, #d62976 62%, #962fbf 85%, #4f5bd5 100%)",
    edge: "#8e1852",
    glow: "rgba(214, 41, 118, 0.45)",
    pos: "right-[8%] top-[7%]",
    size: "size-20",
    iconSize: "size-10",
    anim: "icon-3d-float-a",
    delay: "0s",
    duration: "9.5s",
    depth: 22,
    mobileVisible: true,
  },
  {
    id: "yt-auth",
    type: ChannelTypeEnum.YOUTUBE,
    bg: "linear-gradient(145deg, #ff3d3d 0%, #e60000 60%, #b30000 100%)",
    edge: "#800000",
    glow: "rgba(255, 0, 0, 0.36)",
    pos: "right-[6%] bottom-[12%]",
    size: "size-16",
    iconSize: "size-8",
    anim: "icon-3d-float-b",
    delay: "-2.8s",
    duration: "11s",
    depth: 18,
    mobileVisible: true,
  },
  {
    id: "li-auth",
    type: ChannelTypeEnum.LINKEDIN,
    bg: "linear-gradient(145deg, #3291e6 0%, #0a66c2 60%, #004182 100%)",
    edge: "#00356b",
    glow: "rgba(10, 102, 194, 0.38)",
    pos: "left-[54%] bottom-[6%]",
    size: "size-14",
    iconSize: "size-7",
    anim: "icon-3d-float-c",
    delay: "-1.6s",
    duration: "10.5s",
    depth: 14,
    mobileVisible: false,
  },
  {
    id: "bs-auth",
    type: ChannelTypeEnum.BLUESKY,
    bg: "linear-gradient(145deg, #4cb4ff 0%, #1185fe 58%, #025fc2 100%)",
    edge: "#024c9e",
    glow: "rgba(17, 133, 254, 0.38)",
    pos: "right-[30%] top-[6%]",
    size: "size-12",
    iconSize: "size-6",
    anim: "icon-3d-float-c",
    delay: "-3.6s",
    duration: "12s",
    depth: 16,
    mobileVisible: false,
  },
];

const dashboardTiles: FloatingTile[] = [
  {
    id: "ig-dash",
    type: ChannelTypeEnum.INSTAGRAM,
    bg: "linear-gradient(135deg, #feda75 0%, #fa7e1e 28%, #d62976 62%, #962fbf 85%, #4f5bd5 100%)",
    edge: "#9b1c5a",
    glow: "rgba(214, 41, 118, 0.28)",
    pos: "right-[4%] top-[12%]",
    size: "size-16 sm:size-20",
    iconSize: "size-8 sm:size-10",
    anim: "icon-3d-float-a",
    delay: "0s",
    duration: "12s",
    depth: 12,
    mobileVisible: true,
  },
  {
    id: "yt-dash",
    type: ChannelTypeEnum.YOUTUBE,
    bg: "linear-gradient(145deg, #ff3d3d 0%, #e60000 60%, #b30000 100%)",
    edge: "#850000",
    glow: "rgba(255, 0, 0, 0.22)",
    pos: "left-[22%] bottom-[8%]",
    size: "size-14 sm:size-16",
    iconSize: "size-7 sm:size-8",
    anim: "icon-3d-float-b",
    delay: "-3s",
    duration: "14s",
    depth: 10,
    mobileVisible: false,
  },
  {
    id: "bs-dash",
    type: ChannelTypeEnum.BLUESKY,
    bg: "linear-gradient(145deg, #4cb4ff 0%, #1185fe 58%, #025fc2 100%)",
    edge: "#024c9e",
    glow: "rgba(17, 133, 254, 0.24)",
    pos: "right-[14%] bottom-[14%]",
    size: "size-14",
    iconSize: "size-7",
    anim: "icon-3d-float-c",
    delay: "-5s",
    duration: "13s",
    depth: 10,
    mobileVisible: true,
  },
];

function Tile3D({ tile, subtle }: { tile: FloatingTile; subtle?: boolean }) {
  const icon = getChannelIcon(tile.type);
  return (
    <div
      className={cn(
        "absolute pointer-events-none select-none",
        tile.pos,
        !tile.mobileVisible && "hidden md:block"
      )}
      style={{
        perspective: "1100px",
      }}
    >
      <div
        className={cn(tile.anim)}
        style={{
          animationDelay: tile.delay,
          animationDuration: tile.duration,
        }}
      >
        <div
          className={cn(
            "relative flex items-center justify-center rounded-[26%] text-white",
            tile.size,
            subtle ? "opacity-35 dark:opacity-28 blur-[0.4px]" : "opacity-90 dark:opacity-85"
          )}
          style={{
            background: tile.bg,
            boxShadow: `
              0 5px 0 ${tile.edge},
              0 8px 0 rgba(0, 0, 0, 0.14),
              0 20px 38px -6px ${tile.glow},
              inset 0 2px 3px rgba(255, 255, 255, 0.55),
              inset 0 -3px 6px rgba(0, 0, 0, 0.22)
            `,
          }}
        >
          {/* Specular iPhone-style glass reflection sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[1px] rounded-[25%]"
            style={{
              background:
                "linear-gradient(155deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.12) 34%, transparent 56%)",
            }}
          />
          {icon ? (
            <HugeiconsIcon
              icon={icon}
              color="currentColor"
              className={cn("relative z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)]", tile.iconSize)}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function AmbientGlassBackground() {
  return (
    <div aria-hidden="true" className="ambient-mesh">
      <div className="ambient-orb orb-drift-1 left-[-8%] top-[-6%] size-[34rem] bg-sky-400/20 dark:bg-sky-500/15" />
      <div className="ambient-orb orb-drift-2 right-[-10%] top-[6%] size-[36rem] bg-indigo-400/18 dark:bg-indigo-500/14" />
      <div className="ambient-orb orb-drift-1 left-[30%] bottom-[-14%] size-[34rem] bg-slate-300/25 dark:bg-teal-500/10" />
    </div>
  );
}

export default function FloatingSocial3D({
  variant = "hero",
  className,
}: {
  variant?: Variant;
  className?: string;
}) {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (variant === "dashboard") return;
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setParallax({ x: nx, y: ny });
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => window.removeEventListener("pointermove", handleMove);
  }, [variant]);

  const tiles =
    variant === "auth"
      ? authTiles
      : variant === "dashboard"
        ? dashboardTiles
        : heroTiles;

  const strength = variant === "hero" ? 18 : variant === "auth" ? 14 : 0;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden",
        variant === "dashboard" && "fixed -z-10",
        className
      )}
    >
      <div
        className="relative h-full w-full transition-transform duration-300 ease-out will-change-transform"
        style={
          strength > 0
            ? {
                transform: `translate3d(${parallax.x * strength}px, ${parallax.y * strength}px, 0)`,
              }
            : undefined
        }
      >
        {tiles.map((tile) => (
          <Tile3D key={tile.id} tile={tile} subtle={variant === "dashboard"} />
        ))}
      </div>
    </div>
  );
}
