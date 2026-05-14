"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Drumstick, Eye, EyeOff, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4">
      {/* Background decoration */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand-50 via-white to-amber-50" />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-1/4 -z-10 h-96 w-96 rounded-full bg-brand-300/30 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 bottom-1/4 -z-10 h-96 w-96 rounded-full bg-amber-300/30 blur-3xl"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-[0.035]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, #0f172a 1px, transparent 0)",
          backgroundSize: "20px 20px",
        }}
      />

      <div className="w-full max-w-md space-y-6 animate-fade-in-up">
        <div className="space-y-3 text-center">
          <div className="brand-gradient relative mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-xl shadow-brand-500/30 ring-1 ring-white/30">
            <Drumstick className="h-8 w-8" />
            <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-accentYellow ring-2 ring-white" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Isay Fried Chicken
          </h1>
          <p className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand-700">
            <Sparkles className="h-3 w-3" />
            Point of Sale · v1
          </p>
        </div>
        <Card className="border-slate-200/80 shadow-2xl shadow-brand-200/30 backdrop-blur-sm">
          <CardHeader className="space-y-1.5 pb-4">
            <CardTitle className="text-xl sm:text-2xl">
              Welcome back
            </CardTitle>
            <CardDescription>
              Sign in to access the cashier, kitchen, and management console.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@isaychicken.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  inputMode="email"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    aria-label={showPassword ? "Hide password" : "Show password"}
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
                variant="success"
                size="lg"
                className="w-full text-base font-semibold"
                disabled={loading}
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Signing in..." : "Sign in"}
              </Button>
            </form>

            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
                    Demo credentials
                  </p>
                  <p className="text-slate-500">
                    <span className="font-mono text-slate-700">
                      admin@isaychicken.com
                    </span>{" "}
                    /{" "}
                    <span className="font-mono text-slate-700">admin123</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fillDemo}
                  className="shrink-0 rounded-md border border-brand-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-brand-700 transition-colors hover:bg-brand-50"
                >
                  Use demo
                </button>
              </div>
            </div>
          </CardContent>
        </Card>
        <p className="text-center text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} Isay Fried Chicken. All rights reserved.
        </p>
      </div>
    </div>
  );
}
