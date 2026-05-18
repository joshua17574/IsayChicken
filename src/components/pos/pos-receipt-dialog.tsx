"use client";

import { Printer } from "lucide-react";
import { toast } from "sonner";

import { Receipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { printThermalReceipt } from "@/lib/thermal-printer";
import type { SerializedOrder, SerializedSettings } from "@/types";

export function PosReceiptDialog({
  open,
  onOpenChange,
  order,
  settings,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: SerializedOrder | null;
  settings: SerializedSettings;
}) {
  async function handleThermalPrint() {
    if (!order) return;
    try {
      await printThermalReceipt(order, settings);
      toast.success("Receipt sent to thermal printer");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Thermal print failed",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Order receipt</DialogTitle>
        </DialogHeader>
        {order && <Receipt order={order} settings={settings} />}
        <DialogFooter className="no-print">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button variant="outline" onClick={handleThermalPrint}>
            <Printer className="h-4 w-4" /> Thermal
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
