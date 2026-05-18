"use client";

import { Loader2, Trash } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteUser } from "@/server/users";

export function DeleteUserButton({
  userId,
  userName,
  username,
  disabled = false,
}: {
  userId: string;
  userName: string;
  username: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    try {
      const result = await deleteUser(userId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${userName} deleted`);
      setOpen(false);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Delete failed";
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
        className="border-red-300 text-red-700 hover:bg-red-100"
        title="Delete user"
        onClick={() => setOpen(true)}
        disabled={disabled || loading}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Trash className="h-4 w-4" />
        )}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!loading) setOpen(next);
        }}
        title={`Permanently delete ${userName}?`}
        description={
          <span>
            This removes <strong className="text-slate-800">@{username}</strong>{" "}
            and cannot be undone. To revoke access without deleting, use{" "}
            <strong>Deactivate</strong> instead.
          </span>
        }
        confirmLabel="Delete user"
        loading={loading}
        onConfirm={handleConfirm}
      />
    </>
  );
}
