import { redirect } from "next/navigation";

import { Settings as SettingsIcon } from "lucide-react";

import { SettingsForm } from "@/components/settings/settings-form";
import { PageHeader } from "@/components/layout/page-header";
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
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Configure your business info, tax, payments, and receipts."
        icon={<SettingsIcon className="h-6 w-6" />}
      />
      <SettingsForm settings={settings} />
    </div>
  );
}
