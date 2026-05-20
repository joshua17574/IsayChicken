import { cn } from "@/lib/utils";

/**
 * Module header used on top of every page inside the dashboard shell.
 *
 * Visual style mirrors letson's `ModuleHeader`: a large black title, optional
 * description, and an action area on the right — separated from the page body
 * by a thin bottom border.
 *
 * `icon` and `eyebrow` are kept as opt-in props so existing pages that want a
 * branded badge or eyebrow tag still render the same way as before.
 */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  className,
  icon,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-4">
        {icon && (
          <span className="brand-gradient-vivid flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-emerald-glow ring-1 ring-white/40">
            {icon}
          </span>
        )}
        <div className="min-w-0 space-y-1">
          {eyebrow && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-700">
              {eyebrow}
            </p>
          )}
          <h1 className="font-display text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            {title}
          </h1>
          {description && (
            <p className="max-w-2xl text-sm text-slate-500">{description}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
