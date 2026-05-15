"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export function PaginationControls({
  page,
  totalPages,
  total,
  pageSize,
  showingFrom,
  showingTo,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  showingFrom?: number;
  showingTo?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const from = showingFrom ?? (total === 0 ? 0 : (page - 1) * pageSize + 1);
  const to = showingTo ?? Math.min(total, page * pageSize);
  const isCapped = total >= 5000 && totalPages > 0 && totalPages * pageSize > total;

  function goto(p: number) {
    const next = Math.max(1, Math.min(totalPages, p));
    if (next === page) return;
    const params = new URLSearchParams(Array.from(searchParams.entries()));
    if (next === 1) params.delete("page");
    else params.set("page", String(next));
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm">
      <p className="text-xs text-muted-foreground">
        {total === 0 ? (
          <>No matching records</>
        ) : isCapped ? (
          <>
            Showing <span className="font-semibold text-slate-700">{from.toLocaleString()}-{to.toLocaleString()}</span> of{" "}
            <span className="font-semibold text-slate-700">5,000+</span>
            {" "}(narrow your search)
          </>
        ) : (
          <>
            Showing <span className="font-semibold text-slate-700">{from.toLocaleString()}-{to.toLocaleString()}</span> of{" "}
            <span className="font-semibold text-slate-700">{total.toLocaleString()}</span>
          </>
        )}
      </p>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          aria-label="First page"
          disabled={page <= 1}
          onClick={() => goto(1)}
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => goto(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="px-2 text-xs font-semibold text-slate-700">
          Page {page.toLocaleString()} of {totalPages.toLocaleString()}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          aria-label="Next page"
          disabled={page >= totalPages}
          onClick={() => goto(page + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          aria-label="Last page"
          disabled={page >= totalPages}
          onClick={() => goto(totalPages)}
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
