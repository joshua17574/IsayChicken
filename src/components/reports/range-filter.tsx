"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const OPTIONS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
];

export function RangeFilter({ current }: { current: string }) {
  const router = useRouter();
  const params = useSearchParams();

  function setRange(range: string) {
    const sp = new URLSearchParams(params);
    sp.set("range", range);
    router.replace(`/reports?${sp.toString()}`);
  }

  return (
    <div className="flex items-center gap-2">
      <Select value={current} onValueChange={setRange}>
        <SelectTrigger className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        size="sm"
        onClick={() => window.print()}
        className="no-print"
      >
        Export
      </Button>
    </div>
  );
}
