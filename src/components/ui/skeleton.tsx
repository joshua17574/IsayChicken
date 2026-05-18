import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "shimmer-after relative overflow-hidden rounded-md bg-slate-200/70",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
