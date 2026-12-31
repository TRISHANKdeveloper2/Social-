"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Eye, EyeOff } from "lucide-react";
import Logo from "@/components/logo";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import FloatingSocial3D, { AmbientGlassBackground } from "@/components/floating-social-3d";

const highlights = [
  "Connect up to 7+ social channels in minutes",
  "Capture & organize content ideas on a drag-and-drop board",
  "AI post assistant tailored for each platform",
  "Works smoothly across mobile, tablet, and desktop",
];

export default function SignUpPage() {
  const router = useRouter();
  const { setSessionUser } = useAuth();
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 6) {
      toast.error("Please fill in all fields (password min 6 characters)");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          organizationName: organizationName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to create account");
        return;
      }

      setSessionUser(data.user, data.organization ?? null);
      toast.success("Account created successfully!");
      router.push("/schedule");
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ambient-canvas min-h-screen grid lg:grid-cols-2">
      <AmbientGlassBackground />

      {/* Left Showcase Panel (Desktop) */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-zinc-950/92 text-zinc-100 p-10 xl:p-14 border-r border-white/10">
        <FloatingSocial3D variant="auth" />
        <Link href="/" className="relative z-10 inline-flex items-center gap-2.5 text-zinc-100">
          <div className="flex size-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-950 shadow-sm">
            <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
              <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" stroke="currentColor" strokeWidth="2" />
              <path d="M3.5 9.5H20.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M8.5 14.5L11 16.5L15.5 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-[15px] font-semibold tracking-tight">Lemon.ai</span>
        </Link>

        <div className="relative z-10 max-w-md space-y-8">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight leading-tight text-white">
              Start scheduling smarter in under two minutes.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300/80">
              Create your private workspace and bring your content ideas, drafts, and publishing calendar together.
            </p>
          </div>

          <ul className="space-y-3.5 rounded-2xl border border-white/15 bg-white/[0.06] backdrop-blur-2xl p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_20px_50px_rgba(0,0,0,0.45)]">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-zinc-200">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white/15 text-white">
                  <Check className="size-3" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-zinc-500">
          © {new Date().getFullYear()} Lemon.ai · Built for modern teams
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="relative flex min-h-screen items-center justify-center px-4 py-10 sm:px-8 overflow-hidden">
        <div className="lg:hidden">
          <FloatingSocial3D variant="dashboard" />
        </div>
        <div className="relative z-10 w-full max-w-md rounded-3xl liquid-glass p-6 sm:p-8 flex justify-center">
          <div className="w-full max-w-sm">
          <div className="mb-7">
            <Link href="/" className="inline-block mb-6 lg:hidden">
              <Logo />
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Create your account
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Get started with your free social media workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="Jane Doe"
                autoComplete="name"
                className="h-10"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="orgName">Workspace / Brand Name (optional)</Label>
              <Input
                id="orgName"
                type="text"
                placeholder="My Brand Studio"
                className="h-10"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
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
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  className="h-10 pr-10"
                  minLength={6}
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
              Create account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/sign-in"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary transition-colors"
            >
              Sign in
            </Link>
          </p>
          </div>
        </div>
      </main>
    </div>
  );
}