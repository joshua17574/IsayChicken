import * as React from "react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Container for a row's action buttons in data tables. Provides consistent
 * spacing/alignment so every section (customers, products, categories…) gets
 * the same compact action cluster.
 */
export function RowActions({
  children,
  align = "end",
  className,
}: {
  children: React.ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
}) {
  const alignment =
    align === "end"
      ? "justify-end"
      : align === "center"
        ? "justify-center"
        : "justify-start";
  return (
    <div className={cn("flex items-center gap-1", alignment, className)}>
      {children}
    </div>
  );
}

type Tone = "neutral" | "edit" | "destructive" | "success";

const toneClass: Record<Tone, string> = {
  neutral:
    "text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-slate-300",
  edit:
    "text-amber-700 hover:bg-amber-100/80 hover:text-amber-800 focus-visible:ring-amber-300",
  destructive:
    "text-rose-600 hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-rose-300",
  success:
    "text-brand-700 hover:bg-brand-50 hover:text-brand-800 focus-visible:ring-brand-300",
};

export interface RowActionButtonProps
  extends Omit<ButtonProps, "variant" | "size"> {
  tone?: Tone;
  label: string;
  icon: React.ReactNode;
}

/**
 * Compact icon-only action button intended for inline use in table rows.
 * Always carries an accessible label (rendered to `aria-label` + `title`).
 */
export const RowActionButton = React.forwardRef<
  HTMLButtonElement,
  RowActionButtonProps
>(({ tone = "neutral", label, icon, className, ...props }, ref) => {
  return (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "h-8 w-8 rounded-lg p-0 transition-colors",
        toneClass[tone],
        className,
      )}
      aria-label={label}
      title={label}
      {...props}
    >
      <span className="sr-only">{label}</span>
      {icon}
    </Button>
  );
});
RowActionButton.displayName = "RowActionButton";
