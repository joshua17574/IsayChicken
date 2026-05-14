"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      className="no-print inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted"
      onClick={() => window.print()}
    >
      <Printer className="h-3 w-3" />
      Print
    </button>
  );
}
