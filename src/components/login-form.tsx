"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Drumstick,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });
      if (!res || res.error) {
        toast.error("Invalid username or password");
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

  return (
    <div className="app-canvas relative min-h-screen w-full overflow-hidden">
      {/* Ambient blobs — emerald / teal / lime */}
      <span
        aria-hidden
        className="blob -left-24 -top-24 h-[420px] w-[420px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(16,185,129,0.55), transparent)",
        }}
      />
      <span
        aria-hidden
        className="blob right-[-120px] top-1/3 h-[460px] w-[460px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(20,184,166,0.45), transparent)",
          animationDelay: "1.5s",
        }}
      />
      <span
        aria-hidden
        className="blob bottom-[-160px] left-1/3 h-[420px] w-[420px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(132,204,22,0.30), transparent)",
          animationDelay: "3s",
        }}
      />
      {/* Grid wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-grid-soft bg-grid-24 opacity-[0.35]"
      />

      <main className="relative mx-auto flex min-h-screen max-w-md items-center justify-center p-4 sm:p-6">
        <div className="w-full animate-slide-up space-y-6">
          <div className="flex flex-col items-center gap-3 text-center">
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

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="username" className="text-xs font-semibold">
                    Username
                  </Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="username"
                      type="text"
                      placeholder="isay"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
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
          </div>

          <p className="text-center text-[11px] text-muted-foreground">
            Protected by your team. By signing in you agree to follow store
            policy.
          </p>
        </div>
      </main>
    </div>
  );
}
