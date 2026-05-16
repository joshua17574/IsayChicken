import Link from "next/link";

export function ProductPagination({
  page,
  totalPages,
  searchParams,
  basePath = "/products",
}: {
  page: number;
  totalPages: number;
  searchParams: Record<string, string | undefined>;
  basePath?: string;
}) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  function hrefFor(p: number): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (value === undefined || value === "" || key === "page") continue;
      params.set(key, value);
    }
    params.set("page", String(p));
    return `${basePath}?${params.toString()}`;
  }

  return (
    <nav aria-label="Products page" className="mt-4">
      <ul className="flex flex-wrap justify-center gap-1">
        {pages.map((p) => {
          const active = p === page;
          return (
            <li key={p}>
              <Link
                href={hrefFor(p)}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "inline-flex min-w-[2.25rem] items-center justify-center rounded border border-brand-600 bg-brand-600 px-3 py-1 text-sm font-semibold text-white"
                    : "inline-flex min-w-[2.25rem] items-center justify-center rounded border border-slate-300 bg-white px-3 py-1 text-sm text-brand-600 hover:bg-slate-50"
                }
              >
                {p}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
