import { redirect } from "next/navigation";

import { SettingsForm } from "@/components/settings/settings-form";
import { getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  if (me.role !== "admin") redirect("/dashboard");
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to manage settings.
      </div>
    );
  }
  const settings = await getSettings();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-800">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure your business info, tax, payments, and receipts.
        </p>
      </div>
      <SettingsForm settings={settings} />
    </div>
  );
}
