import { Search } from "lucide-react";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Shared filter toolbar shell used by every list page. Provides a consistent
 * card-like container, padding, and responsive wrap.
 */
export function Toolbar({
  children,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "form";
}) {
  const Tag = as as React.ElementType;
  return (
    <Tag
      className={cn(
        "flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white/80 p-3 shadow-soft backdrop-blur sm:p-4",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/**
 * A single labeled control inside a Toolbar. Stacks the label and the field
 * vertically with a consistent gap and width.
 */
export function ToolbarField({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <Label
        htmlFor={htmlFor}
        className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500"
      >
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export interface ToolbarSearchProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  inputClassName?: string;
  containerClassName?: string;
}

/**
 * A search-styled <Input> with the magnifying-glass affix. Use inside a
 * <ToolbarField>.
 */
export const ToolbarSearch = React.forwardRef<
  HTMLInputElement,
  ToolbarSearchProps
>(({ inputClassName, containerClassName, ...props }, ref) => {
  return (
    <div className={cn("relative", containerClassName)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input ref={ref} className={cn("h-10 pl-9", inputClassName)} {...props} />
    </div>
  );
});
ToolbarSearch.displayName = "ToolbarSearch";

export function ToolbarActions({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("ml-auto flex flex-wrap items-end gap-2", className)}>
      {children}
    </div>
  );
}
