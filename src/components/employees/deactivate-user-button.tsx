"use client";

import { Loader2, UserMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    try {
      const result = await deactivateUser(userId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${userName} deactivated`);
      setOpen(false);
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
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="border-amber-200 text-amber-700 hover:bg-amber-50"
        title="Deactivate user"
        onClick={() => setOpen(true)}
        disabled={disabled || loading}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UserMinus className="h-4 w-4" />
        )}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!loading) setOpen(next);
        }}
        title={`Deactivate ${userName}?`}
        description="They will no longer be able to sign in until reactivated."
        confirmLabel="Deactivate"
        tone="warning"
        loading={loading}
        onConfirm={handleConfirm}
      />
    </>
  );
}
