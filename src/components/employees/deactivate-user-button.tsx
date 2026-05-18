"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { deactivateUser } from "@/server/users";

export function DeactivateUserButton({
  userId,
  userName,
  disabled = false,
}: {
  userId: string;
  userName: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    const ok = window.confirm(
      `Deactivate ${userName}? They will no longer be able to sign in.`,
    );
    if (!ok) return;
    setLoading(true);
    try {
      const result = await deactivateUser(userId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${userName} deactivated`);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Deactivation failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="border-red-200 text-red-700 hover:bg-red-50"
      title="Deactivate user"
      onClick={handleClick}
      disabled={disabled || loading}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Trash2 className="h-4 w-4" />
      )}
    </Button>
  );
}
