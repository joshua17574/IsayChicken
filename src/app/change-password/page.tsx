import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";

import { ChangePasswordForm } from "@/components/change-password-form";
import { getCurrentUser } from "@/lib/auth";
import { mustChangePassword } from "@/lib/password-change";

export const metadata: Metadata = { title: "Change password" };

export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!mustChangePassword(user)) {
    redirect("/dashboard");
  }

  return (
    <div className="app-canvas relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <span
        aria-hidden
        className="blob -left-24 -top-24 h-[420px] w-[420px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(22,163,74,0.45), transparent)",
        }}
      />
      <span
        aria-hidden
        className="blob bottom-[-120px] right-[-80px] h-[380px] w-[380px] animate-float"
        style={{
          background:
            "radial-gradient(closest-side, rgba(250,204,21,0.32), transparent)",
          animationDelay: "1.5s",
        }}
      />
      <main className="surface-card relative z-10 w-full max-w-md overflow-hidden p-7 shadow-soft-lg sm:p-8">
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-1 brand-gradient"
        />
        <div className="mb-6 flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
            <LockKeyhole className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-700">
              Security required
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Change your password
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Seeded or reset accounts must choose a new password before using the POS.
            </p>
          </div>
        </div>
        <ChangePasswordForm username={user.username} />
      </main>
    </div>
  );
}
