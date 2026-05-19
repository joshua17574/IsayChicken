"use client";

import { Sidebar } from "@/components/layout/sidebar";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { Role } from "@/lib/constants";

export function MobileSidebarSheet({
  open,
  onOpenChange,
  userRole,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userRole: Role;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-72 border-0 bg-transparent p-0">
        <Sidebar userRole={userRole} onNavigate={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}
