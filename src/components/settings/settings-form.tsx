"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Boxes,
  CreditCard,
  Loader2,
  Printer,
  Receipt,
  Save,
  Smartphone,
  Store,
  Percent,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { updateSettings } from "@/server/settings-actions";
import { cn } from "@/lib/utils";
import type { SerializedSettings } from "@/types";

const PAYMENT_META: Record<
  "cash" | "gcash" | "card" | "split",
  { label: string; description: string; icon: LucideIcon; tone: string }
> = {
  cash: {
    label: "Cash",
    description: "Accept physical peso payments at the counter",
    icon: Banknote,
    tone: "bg-brand-50 text-brand-700",
  },
  gcash: {
    label: "GCash",
    description: "Accept mobile wallet QR & transfer",
    icon: Smartphone,
    tone: "bg-sky-50 text-sky-700",
  },
  card: {
    label: "Card",
    description: "Allow credit and debit card payments",
    icon: CreditCard,
    tone: "bg-violet-50 text-violet-700",
  },
  split: {
    label: "Split payment",
    description: "Combine two tenders on a single order",
    icon: Receipt,
    tone: "bg-amber-50 text-amber-700",
  },
};

function SectionCard({
  icon: Icon,
  title,
  description,
  tone = "brand",
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  tone?: "brand" | "amber" | "sky" | "violet";
  children: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    brand: "bg-brand-50 text-brand-700",
    amber: "bg-amber-50 text-amber-700",
    sky: "bg-sky-50 text-sky-700",
    violet: "bg-violet-50 text-violet-700",
  };
  return (
    <Card className="hover-lift">
      <CardHeader className="flex flex-row items-start gap-3 space-y-0">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            tones[tone],
          )}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="space-y-1">
          <CardTitle className="text-base">{title}</CardTitle>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Field({
  label,
  helper,
  children,
  className,
}: {
  label: string;
  helper?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
        {label}
      </Label>
      {children}
      {helper && (
        <p className="text-[11px] text-muted-foreground">{helper}</p>
      )}
    </div>
  );
}

export function SettingsForm({
  settings,
}: {
  settings: SerializedSettings;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(settings);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await updateSettings(form);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Settings saved");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-24">
      <SectionCard
        icon={Store}
        title="Business profile"
        description="Identification, address, and contact info printed on receipts."
        tone="brand"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" className="sm:col-span-2">
            <Input
              value={form.businessName}
              onChange={(e) =>
                setForm({ ...form, businessName: e.target.value })
              }
            />
          </Field>
          <Field label="Address">
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Field>
          <Field label="Phone">
            <Input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        icon={Percent}
        title="Tax & defaults"
        description="Set your default tax rate, currency symbol and inventory alerts."
        tone="amber"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Currency symbol" helper="Used on receipts and pricing">
            <Input
              value={form.currencySymbol}
              onChange={(e) =>
                setForm({ ...form, currencySymbol: e.target.value })
              }
            />
          </Field>
          <Field label="Default tax %" helper="Applied to each new order">
            <Input
              type="number"
              step="0.01"
              min={0}
              max={100}
              value={form.taxPercent}
              onChange={(e) =>
                setForm({ ...form, taxPercent: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Low-stock alert" helper="Default threshold for new products">
            <Input
              type="number"
              min={0}
              value={form.lowStockDefault}
              onChange={(e) =>
                setForm({
                  ...form,
                  lowStockDefault: Number(e.target.value),
                })
              }
            />
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        icon={Printer}
        title="Receipt"
        description="Customise the message printed at the bottom of every receipt."
        tone="sky"
      >
        <Field label="Receipt footer" helper="Shown on every printed receipt">
          <Textarea
            value={form.receiptFooter}
            onChange={(e) =>
              setForm({ ...form, receiptFooter: e.target.value })
            }
            rows={2}
          />
        </Field>
      </SectionCard>

      <SectionCard
        icon={CreditCard}
        title="Payment methods"
        description="Toggle which tenders appear at the POS payment screen."
        tone="violet"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {(["cash", "gcash", "card", "split"] as const).map((m) => {
            const meta = PAYMENT_META[m];
            const Icon = meta.icon;
            const enabled = form.paymentMethods[m];
            return (
              <div
                key={m}
                className={cn(
                  "group flex items-center justify-between gap-3 rounded-xl border bg-white p-3 transition-colors",
                  enabled
                    ? "border-brand-200 ring-1 ring-brand-100"
                    : "border-slate-200",
                )}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-xl",
                      meta.tone,
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {meta.label}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {meta.description}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={enabled}
                  onCheckedChange={(v) =>
                    setForm({
                      ...form,
                      paymentMethods: {
                        ...form.paymentMethods,
                        [m]: v,
                      },
                    })
                  }
                />
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard
        icon={Boxes}
        title="Inventory defaults"
        description="Stock-level thresholds applied when new products are added."
        tone="brand"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Default low-stock alert"
            helper="Show a warning when stock falls below this number"
          >
            <Input
              type="number"
              min={0}
              value={form.lowStockDefault}
              onChange={(e) =>
                setForm({
                  ...form,
                  lowStockDefault: Number(e.target.value),
                })
              }
            />
          </Field>
        </div>
      </SectionCard>

      <div className="sticky bottom-0 -mx-2 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur sm:mx-0">
        <div className="text-xs text-muted-foreground">
          Changes apply immediately to all POS terminals.
        </div>
        <Button type="submit" disabled={loading} size="lg" variant="success">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {loading ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
