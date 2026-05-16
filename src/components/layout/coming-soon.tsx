import { Construction } from "lucide-react";

export function ComingSoon({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="p-3">
      <div className="mb-3">
        <h4 className="m-0 text-2xl font-bold text-slate-900">{title}</h4>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Construction className="h-6 w-6" />
          </span>
          <div>
            <p className="text-base font-semibold text-slate-900">
              Coming soon
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {description ??
                "This section is part of the new dashboard structure. Hook it up to the relevant server actions when ready."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
