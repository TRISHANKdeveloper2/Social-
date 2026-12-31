"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Calendar, CheckCircle2, Eye, EyeOff, Sparkles, Layers } from "lucide-react";
import Logo from "@/components/logo";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSessionUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo = searchParams.get("redirect") || "/schedule";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Please enter your email and password");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Invalid credentials");
        return;
      }

      setSessionUser(data.user, data.organization ?? null);
      toast.success(`Welcome back, ${data.user.name}!`);
      router.push(redirectTo);
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8">
        <Link href="/" className="inline-block mb-6 lg:hidden">
          <Logo />
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Welcome back
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Enter your credentials to access your social workspace.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email or Username</Label>
          <Input
            id="email"
            type="text"
            placeholder="admin or you@example.com"
            autoComplete="username"
            className="h-10"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              className="h-10 pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          className="w-full h-10 mt-2"
          disabled={isSubmitting}
        >
          {isSubmitting ? <Spinner className="mr-2 size-4" /> : null}
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          href="/sign-up"
          className="font-medium text-foreground underline underline-offset-4 hover:text-primary transition-colors"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}

export default function SignInPage() {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Left Showcase Panel (Desktop) */}
      <aside className="hidden lg:flex flex-col justify-between bg-zinc-950 text-zinc-100 p-10 xl:p-14 border-r border-border">
        <Link href="/" className="inline-flex items-center gap-2.5 text-zinc-100">
          <div className="flex size-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-950">
            <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
              <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" stroke="currentColor" strokeWidth="2" />
              <path d="M3.5 9.5H20.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M8.5 14.5L11 16.5L15.5 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-[15px] font-semibold tracking-tight">Lemon.ai</span>
        </Link>

        <div className="max-w-md space-y-8">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight leading-tight text-white">
              Your entire social calendar, finally under control.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Plan campaigns, draft posts with AI, and schedule across every channel from one fast, responsive workspace.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                <Calendar className="size-3.5" /> Upcoming Queue
              </span>
              <span className="font-mono">Today</span>
            </div>
            {[
              { time: "09:30 AM", title: "Product launch announcement", channel: "LinkedIn" },
              { time: "01:15 PM", title: "Feature spotlight thread", channel: "X / Twitter" },
              { time: "06:00 PM", title: "Behind-the-scenes carousel", channel: "Instagram" },
            ].map((post) => (
              <div
                key={post.title}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-100">{post.title}</p>
                  <p className="text-[11px] text-zinc-500">{post.channel}</p>
                </div>
                <span className="shrink-0 text-[11px] font-mono text-zinc-400">{post.time}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-4 text-xs text-zinc-400">
            <div className="flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-zinc-200 shrink-0" />
              <span>AI Assistant</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Layers className="size-3.5 text-zinc-200 shrink-0" />
              <span>Workspaces</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-zinc-200 shrink-0" />
              <span>Auto Publish</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-zinc-500">
          © {new Date().getFullYear()} Lemon.ai · Built for modern teams
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
        <Suspense fallback={<Spinner />}>
          <SignInForm />
        </Suspense>
      </main>
    </div>
  );
}