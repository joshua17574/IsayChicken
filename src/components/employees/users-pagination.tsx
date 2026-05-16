"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

export function UsersPagination({
  page,
  totalPages,
}: {
  page: number;
  totalPages: number;
}) {
  const searchParams = useSearchParams();
  if (totalPages <= 1) return null;

  function makeHref(target: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(target));
    return `/employees?${params.toString()}`;
  }

  const items: number[] = [];
  for (let i = 1; i <= totalPages; i += 1) items.push(i);

  return (
    <nav
      className="mt-4 flex justify-center"
      aria-label="Users pagination"
    >
      <ul className="flex flex-wrap items-center gap-1">
        {items.map((p) => (
          <li key={p}>
            <Link
              href={makeHref(p)}
              aria-current={p === page ? "page" : undefined}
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
      </ul>
    </nav>
  );
}
