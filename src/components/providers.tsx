"use client";

import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";

import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <TooltipProvider delayDuration={150} skipDelayDuration={300}>
        {children}
      </TooltipProvider>
      <Toaster
        position="top-right"
        richColors
        toastOptions={{
          classNames: {
            toast: "rounded-xl border",
          },
        }}
      />
    </SessionProvider>
  );
}
