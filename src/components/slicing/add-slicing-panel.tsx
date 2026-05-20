"use client";

import { useRouter } from "next/navigation";

import { SliceForm } from "@/components/slicing/slice-form";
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
    <SliceForm
      products={products}
      defaultOpen
      onCloseAction={() => router.push(returnTo)}
    />
  );
}
