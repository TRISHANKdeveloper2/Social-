"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  Columns3,
  Menu,
  ShieldCheck,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import Logo from "@/components/logo";
import UserMenu from "@/components/user-menu";
import { ModeToggle } from "@/components/dark-mode-toggle";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ChannelTypeEnum, getChannelIcon } from "@/constants/channels";
import { PLAN_CONFIG, type PlanType } from "@/lib/auth/constants";
import FloatingSocial3D, { AmbientGlassBackground } from "@/components/floating-social-3d";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Features", href: "#features" },
  { label: "Platforms", href: "#platforms" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

const platforms = [
  { type: ChannelTypeEnum.TWITTER, name: "X / Twitter", color: "#111827" },
  { type: ChannelTypeEnum.LINKEDIN, name: "LinkedIn", color: "#0A66C2" },
  { type: ChannelTypeEnum.INSTAGRAM, name: "Instagram", color: "#E1306C" },
  { type: ChannelTypeEnum.YOUTUBE, name: "YouTube", color: "#FF0000" },
  { type: ChannelTypeEnum.FACEBOOK, name: "Facebook", color: "#1877F2" },
  { type: ChannelTypeEnum.THREADS, name: "Threads", color: "#111827" },
  { type: ChannelTypeEnum.BLUESKY, name: "Bluesky", color: "#1185FE" },
];

const PLAN_ORDER: PlanType[] = ["free", "pro", "premium"];

const faqs = [
  {
    q: "Which social media platforms are supported?",
    a: "You can connect and schedule across X (Twitter), LinkedIn, Instagram, YouTube, Facebook, Threads, and Bluesky from a single workspace.",
  },
  {
    q: "Can I manage multiple brands or client accounts?",
    a: "Yes. Switch seamlessly between isolated workspaces, each with its own connected channels, content ideas board, and publishing calendar.",
  },
  {
    q: "How does the AI assistant help with posting?",
    a: "Use AI to brainstorm fresh post ideas on your Kanban board, rewrite drafts for specific platform character limits, and polish tone before scheduling.",
  },
  {
    q: "Does Lemon.ai work properly on mobile devices?",
    a: "Yes. Every screen — from the calendar and list views to the Kanban board and post composer — adapts cleanly across phones, tablets, and desktops.",
  },
];

type PreviewTab = "calendar" | "ideas" | "composer";

const sampleCalendarPosts = [
  { day: "Mon", date: "14", items: [{ title: "Product launch thread", time: "9:30 AM", channel: "X", color: "#111827" }] },
  { day: "Tue", date: "15", items: [{ title: "Founder lesson carousel", time: "11:00 AM", channel: "IN", color: "#0A66C2" }, { title: "Behind the scenes reel", time: "6:00 PM", channel: "IG", color: "#E1306C" }] },
  { day: "Wed", date: "16", items: [{ title: "Q4 growth breakdown", time: "10:00 AM", channel: "BS", color: "#1185FE" }] },
  { day: "Thu", date: "17", items: [{ title: "Customer story spotlight", time: "2:00 PM", channel: "IN", color: "#0A66C2" }] },
  { day: "Fri", date: "18", items: [{ title: "Weekly changelog post", time: "4:30 PM", channel: "TH", color: "#111827" }] },
];

const sampleIdeas = [
  {
    col: "Backlog",
    dot: "bg-slate-400",
    cards: [
      { title: "5 mistakes teams make with scheduling", tag: "Thread" },
      { title: "Design teardown: clean SaaS onboarding", tag: "Carousel" },
    ],
  },
  {
    col: "Drafting",
    dot: "bg-primary",
    cards: [
      { title: "How we cut posting time by 70%", tag: "Case study" },
    ],
  },
  {
    col: "Ready to post",
    dot: "bg-emerald-500",
    cards: [
      { title: "Product update v2.4 highlights", tag: "Launch" },
      { title: "Weekend Q&A prompt", tag: "Engagement" },
    ],
  },
];

export default function LandingPage() {
  const { isSignedIn } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<PreviewTab>("calendar");

  return (
    <div className="ambient-canvas min-h-screen text-foreground flex flex-col">
      <AmbientGlassBackground />

      {/* Sticky Liquid Glass Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/50 dark:border-white/10 liquid-glass-strong">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="shrink-0">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ModeToggle />

            <div className="hidden items-center gap-2 sm:flex">
              {!isSignedIn ? (
                <>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/sign-in">Log in</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link href="/sign-up">
                      Get started
                      <ArrowRight className="ml-1.5 size-3.5" />
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild size="sm">
                    <Link href="/schedule">Open workspace</Link>
                  </Button>
                  <UserMenu size="sm" />
                </>
              )}
            </div>

            {/* Mobile menu drawer */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="md:hidden liquid-glass"
                  aria-label="Open menu"
                >
                  <Menu className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[290px] sm:w-[320px] p-0 flex flex-col liquid-glass-strong">
                <SheetHeader className="text-left px-5 py-4 border-b">
                  <SheetTitle>
                    <Logo />
                  </SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-1 px-3 py-4 flex-1">
                  {navItems.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      {item.label}
                    </a>
                  ))}
                </nav>
                <div className="mt-auto border-t border-white/40 dark:border-white/10 px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] flex flex-col gap-2.5">
                  {!isSignedIn ? (
                    <>
                      <Button asChild variant="outline" className="w-full h-10">
                        <Link href="/sign-in" onClick={() => setMobileMenuOpen(false)}>
                          Log in
                        </Link>
                      </Button>
                      <Button asChild className="w-full h-10">
                        <Link href="/sign-up" onClick={() => setMobileMenuOpen(false)}>
                          Get started free
                        </Link>
                      </Button>
                    </>
                  ) : (
                    <Button asChild className="w-full h-10">
                      <Link href="/schedule" onClick={() => setMobileMenuOpen(false)}>
                        Open workspace
                      </Link>
                    </Button>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section with 3D Floating Social Icons */}
        <section className="relative overflow-hidden border-b border-white/40 dark:border-white/10">
          <FloatingSocial3D variant="hero" />
          <div className="relative z-10 mx-auto max-w-6xl px-4 pb-16 pt-20 sm:px-6 sm:pb-24 sm:pt-20">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl md:text-6xl leading-[1.08]">
                Plan, draft, and schedule social content from one workspace
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Replace messy spreadsheets and scattered tabs. Capture ideas on a visual board, tailor posts with AI, and publish reliably across every channel.
              </p>

              <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                {!isSignedIn ? (
                  <>
                    <Button asChild size="lg" className="h-11 px-6 text-sm font-medium rounded-full shadow-lg shadow-primary/20">
                      <Link href="/sign-up">
                        Start scheduling free
                        <ArrowRight className="ml-2 size-4" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="lg" className="h-11 px-6 text-sm font-medium rounded-full liquid-glass hover:bg-white/80 dark:hover:bg-white/10">
                      <Link href="/sign-in">Sign in to workspace</Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild size="lg" className="h-11 px-6 text-sm font-medium rounded-full shadow-lg shadow-primary/20">
                      <Link href="/schedule">
                        Go to schedule
                        <ArrowRight className="ml-2 size-4" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="lg" className="h-11 px-6 text-sm font-medium rounded-full liquid-glass hover:bg-white/80 dark:hover:bg-white/10">
                      <Link href="/ideas">Open ideas board</Link>
                    </Button>
                  </>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground sm:text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-full liquid-glass px-3 py-1">
                  <Check className="size-3.5 text-primary" />
                  7+ social channels
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full liquid-glass px-3 py-1">
                  <Check className="size-3.5 text-primary" />
                  AI drafting built in
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full liquid-glass px-3 py-1">
                  <Check className="size-3.5 text-primary" />
                  Multi-workspace ready
                </span>
              </div>
            </div>

            {/* Interactive Liquid Glass Product Preview Window */}
            <div className="mx-auto mt-12 max-w-5xl sm:mt-16">
              <div className="overflow-hidden rounded-3xl liquid-glass">
                {/* Browser/App Chrome Bar */}
                <div className="flex flex-col gap-3 border-b border-white/50 dark:border-white/10 bg-white/30 dark:bg-white/[0.04] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-border" />
                    <span className="size-2.5 rounded-full bg-border" />
                    <span className="size-2.5 rounded-full bg-border" />
                    <span className="ml-2 text-xs font-mono text-muted-foreground truncate">
                      app.lemon.ai / {previewTab}
                    </span>
                  </div>
                  <div className="inline-flex rounded-lg border border-border bg-background p-0.5 self-start sm:self-auto">
                    {([
                      { id: "calendar", label: "Calendar", icon: Calendar },
                      { id: "ideas", label: "Ideas", icon: Columns3 },
                      { id: "composer", label: "AI Composer", icon: Sparkles },
                    ] as const).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPreviewTab(tab.id)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all",
                          previewTab === tab.id
                            ? "bg-foreground text-background shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <tab.icon className="size-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preview Content */}
                <div className="p-4 sm:p-6">
                  {previewTab === "calendar" && (
                    <div>
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">Weekly Content Queue</p>
                          <p className="text-xs text-muted-foreground">6 posts scheduled across 5 channels</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs font-mono">12 Published</Badge>
                          <Badge variant="outline" className="text-xs font-mono">6 Queued</Badge>
                        </div>
                      </div>
                      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
                        {sampleCalendarPosts.map((col, idx) => (
                          <div
                            key={col.day}
                            className={cn(
                              "rounded-xl border border-border p-3 bg-background",
                              idx === 1 && "ring-1 ring-primary/30 bg-primary/[0.02]"
                            )}
                          >
                            <div className="mb-2.5 flex items-center justify-between">
                              <span className="text-xs font-medium text-muted-foreground">{col.day}</span>
                              <span
                                className={cn(
                                  "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold font-mono",
                                  idx === 1 ? "bg-primary text-primary-foreground" : "text-foreground"
                                )}
                              >
                                {col.date}
                              </span>
                            </div>
                            <div className="space-y-2">
                              {col.items.map((item) => (
                                <div
                                  key={item.title}
                                  className="rounded-lg border border-border/80 bg-card p-2.5 text-left"
                                >
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <span
                                      className="inline-flex size-4 items-center justify-center rounded text-[9px] font-bold text-white shrink-0"
                                      style={{ backgroundColor: item.color }}
                                    >
                                      {item.channel}
                                    </span>
                                    <span className="text-[11px] font-mono text-muted-foreground">
                                      {item.time}
                                    </span>
                                  </div>
                                  <p className="text-xs font-medium text-foreground leading-snug line-clamp-2">
                                    {item.title}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {previewTab === "ideas" && (
                    <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
                      {sampleIdeas.map((column) => (
                        <div
                          key={column.col}
                          className="rounded-xl border border-border bg-muted/35 p-3"
                        >
                          <div className="mb-3 flex items-center justify-between px-1">
                            <div className="flex items-center gap-2">
                              <span className={cn("size-2 rounded-full", column.dot)} />
                              <span className="text-xs font-semibold text-foreground">{column.col}</span>
                            </div>
                            <span className="text-xs font-mono text-muted-foreground">
                              {column.cards.length}
                            </span>
                          </div>
                          <div className="space-y-2.5">
                            {column.cards.map((card) => (
                              <div
                                key={card.title}
                                className="rounded-lg border border-border bg-card p-3 shadow-xs"
                              >
                                <p className="text-sm font-medium text-foreground leading-snug">
                                  {card.title}
                                </p>
                                <div className="mt-2.5">
                                  <Badge variant="secondary" className="text-[10px]">
                                    {card.tag}
                                  </Badge>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {previewTab === "composer" && (
                    <div className="grid gap-4 grid-cols-1 md:grid-cols-5">
                      <div className="md:col-span-3 rounded-xl border border-border bg-background p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">Master Draft</span>
                          <Badge variant="outline" className="text-[10px] font-mono">142 / 280</Badge>
                        </div>
                        <p className="text-sm leading-relaxed text-foreground">
                          Shipping faster starts with removing friction. We moved our weekly content planning, AI drafts, and scheduling into one workspace — saving 6+ hours every week.
                        </p>
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                          <Badge variant="secondary" className="text-xs gap-1">
                            <Wand2 className="size-3" /> Shorten for X
                          </Badge>
                          <Badge variant="secondary" className="text-xs gap-1">
                            <Sparkles className="size-3" /> Expand for LinkedIn
                          </Badge>
                        </div>
                      </div>
                      <div className="md:col-span-2 rounded-xl border border-border bg-muted/35 p-4">
                        <p className="text-xs font-medium text-muted-foreground mb-3">Live Preview · LinkedIn</p>
                        <div className="rounded-lg border border-border bg-card p-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <div className="size-8 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-semibold">
                              LA
                            </div>
                            <div>
                              <p className="text-xs font-semibold">Lemon.ai Team</p>
                              <p className="text-[10px] text-muted-foreground">Scheduled · Tue 11:00 AM</p>
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            Shipping faster starts with removing friction. We moved our weekly content planning, AI drafts, and scheduling into one workspace.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platforms Strip */}
        <section id="platforms" className="border-b border-white/40 dark:border-white/10 bg-white/25 dark:bg-white/[0.02] backdrop-blur-sm">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Connect and publish everywhere your audience lives
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {platforms.map((platform) => {
                const icon = getChannelIcon(platform.type);
                return (
                  <div
                    key={platform.type}
                    className="flex items-center justify-center gap-2.5 rounded-2xl liquid-glass-card px-3 py-3 text-sm font-medium text-foreground"
                  >
                    {icon ? (
                      <div
                        className="flex size-6 shrink-0 items-center justify-center rounded-md text-white shadow-xs"
                        style={{ backgroundColor: platform.color }}
                      >
                        <HugeiconsIcon icon={icon} color="currentColor" className="size-3.5" />
                      </div>
                    ) : null}
                    <span className="truncate text-xs sm:text-[13px]">{platform.name}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Everything your content workflow needs
            </h2>
            <p className="mt-3 text-base text-muted-foreground">
              Built for solo creators, growing startups, and multi-client agencies who value speed and clarity.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Calendar,
                title: "Visual Calendar & Queue",
                desc: "Switch effortlessly between month, week, and status-grouped list views with clear overdue and published indicators.",
              },
              {
                icon: Wand2,
                title: "AI Drafting & Adaptation",
                desc: "Turn a rough note into tailored posts per channel, respect character limits, and generate new content ideas instantly.",
              },
              {
                icon: ShieldCheck,
                title: "Workspaces & Role Controls",
                desc: "Manage separate brands, custom permissions, and team plans from a dedicated admin control panel.",
              },
              {
                icon: Columns3,
                title: "Drag-and-Drop Idea Board",
                desc: "Capture inspiration with images, organize ideas into stages, and drop any idea directly into your post composer.",
              },
              {
                icon: Zap,
                title: "Automated Publishing",
                desc: "Queue posts ahead of time and let background workers publish reliably on schedule — no manual reminders needed.",
              },
              {
                icon: Sparkles,
                title: "Accurate Channel Previews",
                desc: "Preview exactly how your copy and media will look on X, LinkedIn, Instagram, YouTube, Threads, and Bluesky.",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="group rounded-3xl liquid-glass-card p-6"
              >
                <div className="mb-4 inline-flex size-10 items-center justify-center rounded-xl border border-white/60 dark:border-white/15 bg-white/60 dark:bg-white/10 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary shadow-xs">
                  <feature.icon className="size-5" />
                </div>
                <h3 className="text-base font-semibold text-foreground">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="border-y border-white/40 dark:border-white/10 bg-white/25 dark:bg-white/[0.02] backdrop-blur-sm">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Simple, transparent pricing
              </h2>
              <p className="mt-3 text-base text-muted-foreground">
                Start free and upgrade when your team needs unlimited posts, AI assistance, and more channels.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {PLAN_ORDER.map((planKey) => {
                const plan = PLAN_CONFIG[planKey];
                const isPopular = planKey === "pro";
                return (
                  <div
                    key={planKey}
                    className={cn(
                      "relative flex flex-col rounded-3xl liquid-glass-card p-6 sm:p-7",
                      isPopular && "ring-2 ring-primary/40 border-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-semibold text-foreground">{plan.name}</h3>
                      {isPopular && <Badge className="text-[11px] rounded-full">Most Popular</Badge>}
                    </div>
                    <p className="mt-1.5 text-sm text-muted-foreground">{plan.description}</p>
                    <div className="mt-6 flex items-baseline gap-1">
                      <span className="text-4xl font-semibold tracking-tight font-mono text-foreground">
                        {plan.price}
                      </span>
                      <span className="text-sm text-muted-foreground">/month</span>
                    </div>

                    <ul className="mt-6 flex-1 space-y-3 border-t border-border/60 pt-6">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5 text-sm text-foreground">
                          <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <Button
                      asChild
                      variant={isPopular ? "default" : "outline"}
                      className="mt-8 w-full rounded-full"
                    >
                      <Link href="/sign-up">
                        Get started with {plan.name}
                      </Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Frequently asked questions
            </h2>
            <p className="mt-3 text-base text-muted-foreground">
              Quick answers about workspaces, scheduling, and supported platforms.
            </p>
          </div>
          <div className="mt-10 rounded-3xl liquid-glass px-5 py-2 sm:px-7">
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((item, idx) => (
                <AccordionItem key={item.q} value={`faq-${idx}`} className={idx === faqs.length - 1 ? "border-b-0" : ""}>
                  <AccordionTrigger className="text-left text-sm sm:text-base font-medium">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="rounded-2xl border border-border bg-foreground px-6 py-12 text-center text-background sm:px-12 sm:py-16">
            <h2 className="mx-auto max-w-2xl text-2xl font-semibold tracking-tight sm:text-4xl">
              Bring calm to your social media calendar today
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-background/75 sm:text-base">
              Create your workspace in seconds and schedule your next week of content across every platform.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="h-11 px-6 text-sm font-medium bg-background text-foreground hover:bg-background/90"
              >
                <Link href={isSignedIn ? "/schedule" : "/sign-up"}>
                  {isSignedIn ? "Open workspace" : "Create free account"}
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-muted/20">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <Logo size="sm" />
          <div className="flex flex-wrap items-center justify-center gap-5">
            {navItems.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-foreground transition-colors">
                {item.label}
              </a>
            ))}
            <Link href="/sign-in" className="hover:text-foreground transition-colors">
              Sign in
            </Link>
          </div>
          <p>© {new Date().getFullYear()} Lemon.ai. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
