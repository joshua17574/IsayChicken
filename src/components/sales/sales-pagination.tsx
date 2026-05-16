"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

export function SalesPagination({
  basePath,
  page,
  totalPages,
}: {
  basePath: string;
  page: number;
  totalPages: number;
}) {
  const searchParams = useSearchParams();
  if (totalPages <= 1) return null;

  function makeHref(target: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(target));
    return `${basePath}?${params.toString()}`;
  }

  const items: number[] = [];
  for (let i = 1; i <= totalPages; i += 1) items.push(i);

  return (
    <nav
      className="mt-4 flex justify-center no-print"
      aria-label="Sales pagination"
    >
      <ul className="flex flex-wrap items-center gap-1">
        {page > 1 ? (
          <li>
            <Link
              href={makeHref(page - 1)}
              className="inline-flex h-8 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 transition-colors hover:bg-slate-50"
            >
              Previous
            </Link>
          </li>
        ) : (
          <li>
            <span className="inline-flex h-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-400">
              Previous
            </span>
          </li>
        )}
        {items.map((p) => (
          <li key={p}>
            <Link
              href={makeHref(p)}
              className={[
                "inline-flex h-8 min-w-[2rem] items-center justify-center rounded-md border px-3 text-sm transition-colors",
                p === page
                  ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
              ].join(" ")}
            >
              {p}
            </Link>
          </li>
        ))}
        {page < totalPages ? (
          <li>
            <Link
              href={makeHref(page + 1)}
              className="inline-flex h-8 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 transition-colors hover:bg-slate-50"
            >
              Next
            </Link>
          </li>
        ) : (
          <li>
            <span className="inline-flex h-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-400">
              Next
            </span>
          </li>
        )}
      </ul>
    </nav>
  );
}
