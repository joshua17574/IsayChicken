import { cn } from "@/lib/utils";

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
        "relative overflow-hidden rounded-2xl border border-emerald-100/80 bg-white/80 px-5 py-4 shadow-soft backdrop-blur sm:px-6",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-emerald-200/40 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-teal-200/30 blur-3xl"
      />
      <div className="relative flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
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
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">
              {title}
            </h1>
            {description && (
              <p className="max-w-2xl text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </div>
  );
}
