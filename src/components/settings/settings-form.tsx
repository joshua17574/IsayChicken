"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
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
import type { SerializedSettings } from "@/types";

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
      await updateSettings(form);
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
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Business information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label className="text-xs">Business name</Label>
            <Input
              value={form.businessName}
              onChange={(e) =>
                setForm({ ...form, businessName: e.target.value })
              }
            />
          </div>
          <div>
            <Label className="text-xs">Address</Label>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs">Phone</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs">Currency symbol</Label>
            <Input
              value={form.currencySymbol}
              onChange={(e) =>
                setForm({ ...form, currencySymbol: e.target.value })
              }
            />
          </div>
          <div>
            <Label className="text-xs">Default tax %</Label>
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
          </div>
          <div>
            <Label className="text-xs">Low-stock default</Label>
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
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs">Receipt footer</Label>
            <Textarea
              value={form.receiptFooter}
              onChange={(e) =>
                setForm({ ...form, receiptFooter: e.target.value })
              }
              rows={2}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment methods</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {(["cash", "gcash", "card", "split"] as const).map((m) => (
            <div
              key={m}
              className="flex items-center justify-between rounded-lg border p-3"
            >
              <div>
                <p className="text-sm font-medium capitalize">{m}</p>
                <p className="text-xs text-muted-foreground">
                  Enable {m} payments at the POS
                </p>
              </div>
              <Switch
                checked={form.paymentMethods[m]}
                onCheckedChange={(v) =>
                  setForm({
                    ...form,
                    paymentMethods: { ...form.paymentMethods, [m]: v },
                  })
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={loading} size="lg">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Save settings
        </Button>
      </div>
    </form>
  );
}
