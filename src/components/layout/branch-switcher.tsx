"use client";

import { Building2 } from "lucide-react";
import { useState, useTransition } from "react";

export type BranchOption = {
  branchId: string;
  name: string;
};

export function BranchSwitcher({
  branches,
  activeBranchId,
}: {
  branches: BranchOption[];
  activeBranchId: string;
}) {
  const [value, setValue] = useState(activeBranchId);
  const [pending, startTransition] = useTransition();
  if (branches.length <= 1) return null;

  return (
    <label className="hidden items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-brand-800 sm:flex">
      <Building2 className="h-4 w-4" />
      <span className="sr-only">Active branch</span>
      <select
        value={value}
        disabled={pending}
        className="bg-transparent text-xs font-bold outline-none"
        aria-label="Switch active branch"
        onChange={(event) => {
          const branchId = event.target.value;
          setValue(branchId);
          startTransition(async () => {
            const response = await fetch("/api/branch", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ branchId }),
            });
            if (response.ok) window.location.reload();
          });
        }}
      >
        {branches.map((branch) => (
          <option key={branch.branchId} value={branch.branchId}>
            {branch.name}
          </option>
        ))}
      </select>
    </label>
  );
}
