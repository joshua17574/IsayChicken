import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertTriangle, Drumstick, Terminal } from "lucide-react";

import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
  if (!(await isDbConfigured())) return <DbNotConfigured />;
  return <LoginForm />;
}

function DbNotConfigured() {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-50">
      <span
        aria-hidden
        className="blob -left-24 -top-24 h-[420px] w-[420px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(74,222,128,0.5), transparent)",
        }}
      />
      <span
        aria-hidden
        className="blob bottom-[-120px] right-[-80px] h-[380px] w-[380px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(251,191,36,0.4), transparent)",
          animationDelay: "1.5s",
        }}
      />
      <div className="relative flex min-h-screen w-full items-center justify-center p-4">
        <div className="w-full max-w-md animate-slide-up space-y-6">
          <div className="space-y-3 text-center">
            <div className="brand-gradient mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-brand-glow">
              <Drumstick className="h-8 w-8" />
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">
              Isay Fried Chicken
            </h1>
            <p className="text-sm text-muted-foreground">
              Point of Sale System
            </p>
          </div>
          <div className="surface-card overflow-hidden">
            <div className="flex items-start gap-3 border-b border-amber-100 bg-amber-50/80 p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-amber-glow">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <p className="text-base font-bold text-amber-900">
                  Database not configured
                </p>
                <p className="text-sm text-amber-900/80">
                  Sign-in is disabled because{" "}
                  <code className="font-mono">MONGODB_URI</code> is not set.
                </p>
              </div>
            </div>
            <div className="space-y-3 p-5 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">To enable sign-in:</p>
              <ol className="space-y-2">
                {[
                  <>
                    Add <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">MONGODB_URI</code> to{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">.env.local</code> (see{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">.env.example</code>).
                  </>,
                  <>
                    Run <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">npm run seed</code> to create demo users.
                  </>,
                  <>
                    Restart the dev server and sign in with{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">admin@isaychicken.com</code> /{" "}
                    the password printed by{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">npm run seed</code>.
                  </>,
                ].map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <p>
                  Tip: copy <code className="font-mono">.env.example</code> to{" "}
                  <code className="font-mono">.env.local</code> and fill in
                  your MongoDB connection string.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
