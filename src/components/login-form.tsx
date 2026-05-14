"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  ChefHat,
  Drumstick,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: Flame,
    title: "Faster service",
    description: "Take orders, fire to kitchen, and print receipts in seconds.",
  },
  {
    icon: ChefHat,
    title: "Live kitchen board",
    description: "Auto-refreshing tickets with overdue alerts so nothing burns.",
  },
  {
    icon: Sparkles,
    title: "Smart insights",
    description: "Daily KPIs, best sellers, and payment mix at a glance.",
  },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (!res || res.error) {
        toast.error("Invalid email or password");
      } else {
        toast.success("Welcome back!");
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      toast.error("Something went wrong, please try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo() {
    setEmail("admin@isaychicken.com");
    setPassword("admin123");
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-50">
      {/* Ambient blobs */}
      <span
        aria-hidden
        className="blob -left-24 -top-24 h-[420px] w-[420px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(74,222,128,0.55), transparent)",
        }}
      />
      <span
        aria-hidden
        className="blob right-[-120px] top-1/3 h-[460px] w-[460px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(251,191,36,0.45), transparent)",
          animationDelay: "1.5s",
        }}
      />
      <span
        aria-hidden
        className="blob bottom-[-160px] left-1/3 h-[420px] w-[420px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(248,113,113,0.35), transparent)",
          animationDelay: "3s",
        }}
      />
      {/* Grid wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-grid-soft bg-grid-24 opacity-[0.45]"
      />

      <div className="relative mx-auto grid min-h-screen max-w-7xl grid-cols-1 items-stretch gap-0 p-4 sm:p-6 lg:grid-cols-2 lg:gap-10 lg:p-10">
        {/* LEFT: Brand panel */}
        <aside className="hidden flex-col justify-between rounded-3xl border border-white/40 bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 p-10 text-white shadow-soft-lg lg:flex">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-3xl opacity-50"
            style={{
              backgroundImage:
                "radial-gradient(circle at 90% 0%, rgba(250,204,21,0.35), transparent 50%), radial-gradient(circle at 0% 100%, rgba(251,146,60,0.35), transparent 45%)",
            }}
          />
          <div className="relative space-y-6">
            <div className="inline-flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur ring-1 ring-white/30">
                <Drumstick className="h-6 w-6" />
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/80">
                  Isay Fried Chicken
                </p>
                <p className="text-base font-bold">Point of Sale</p>
              </div>
            </div>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">
              Crispy on the outside,
              <br />
              <span className="bg-gradient-to-r from-amber-200 via-yellow-100 to-orange-200 bg-clip-text text-transparent">
                organized on the inside.
              </span>
            </h1>
            <p className="max-w-md text-base text-white/85">
              Take orders fast, fire to the kitchen instantly, and watch your
              sales grow — all from one beautiful dashboard your team will love.
            </p>
          </div>

          <div className="relative grid gap-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/25">
                  <f.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{f.title}</p>
                  <p className="text-xs text-white/80">{f.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="relative flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <div className="flex items-center gap-2">
              <div className="flex -space-x-2">
                {[...Array(3)].map((_, i) => (
                  <span
                    key={i}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-400 text-xs font-bold text-amber-950 ring-2 ring-brand-600"
                  >
                    {"AKM"[i]}
                  </span>
                ))}
              </div>
              <div className="text-xs">
                <p className="font-semibold">Loved by busy crews</p>
                <p className="flex items-center gap-1 text-white/80">
                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  <span className="ml-1 font-medium">5.0 from the floor</span>
                </p>
              </div>
            </div>
            <Timer className="h-5 w-5 text-white/70" />
          </div>
        </aside>

        {/* RIGHT: Form */}
        <main className="flex items-center justify-center">
          <div className="w-full max-w-md animate-slide-up space-y-6">
            {/* Mobile brand */}
            <div className="flex flex-col items-center gap-3 text-center lg:hidden">
              <div className="brand-gradient flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-brand-glow">
                <Drumstick className="h-8 w-8" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-700">
                  Isay Fried Chicken
                </p>
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
                  Welcome back
                </h1>
              </div>
            </div>

            <div className="surface-card relative overflow-hidden p-7 sm:p-8">
              <span
                aria-hidden
                className="absolute inset-x-0 top-0 h-1 brand-gradient animate-gradient-x"
                style={{ backgroundSize: "200% 200%" }}
              />
              <div className="hidden text-balance space-y-1 lg:block">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-700">
                  Sign in
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Welcome back, chef.
                </h2>
                <p className="text-sm text-muted-foreground">
                  Enter your credentials to access the dashboard.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold">
                    Email
                  </Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@isaychicken.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                      className="h-11 pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="password"
                      className="text-xs font-semibold"
                    >
                      Password
                    </Label>
                    <span className="text-[11px] text-muted-foreground">
                      Forgot? Ask your admin.
                    </span>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                      className="h-11 pl-9 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  variant="success"
                  className={cn(
                    "h-12 w-full text-base font-semibold shadow-brand-glow",
                    loading && "opacity-90",
                  )}
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                  {loading ? "Signing in..." : "Sign in to dashboard"}
                </Button>
              </form>

              <div className="mt-6 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                <span className="h-px flex-1 bg-slate-200" /> Demo access
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={fillDemo}
                className="mt-4 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left text-xs transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:bg-brand-50/60 hover:shadow-sm"
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block font-semibold text-slate-900">
                      Use demo admin
                    </span>
                    <span className="block text-muted-foreground">
                      admin@isaychicken.com · admin123
                    </span>
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <p className="text-center text-[11px] text-muted-foreground">
              Protected by your team. By signing in you agree to follow store
              policy.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
