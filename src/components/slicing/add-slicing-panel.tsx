"use client";

import { useRouter } from "next/navigation";

import { SliceFormBody } from "@/components/slicing/slice-form";
import { Card, CardContent } from "@/components/ui/card";
import type { SerializedProduct } from "@/types";

export function AddSlicingPanel({
  products,
  returnTo = "/slicing/history",
}: {
  products: SerializedProduct[];
  returnTo?: string;
}) {
  const router = useRouter();
  return (
    <Card>
      <CardContent className="p-6">
        <SliceFormBody
          products={products}
          onSuccess={() => router.push(returnTo)}
          onCancel={() => router.push(returnTo)}
        />
      </CardContent>
    </Card>
  );
}
