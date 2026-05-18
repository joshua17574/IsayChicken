"use client";

import { Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { updateMyProfile } from "@/server/users";

export function MyProfileForm({
  user,
}: {
  user: { id: string; name: string; username: string; role: Role };
}) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  async function handleSaveName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Name is required");
      return;
    }
    if (trimmed === user.name.trim()) {
      toast.info("No changes to save");
      return;
    }
    setSavingName(true);
    try {
      const result = await updateMyProfile({ name: trimmed });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Profile updated");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update profile",
      );
    } finally {
      setSavingName(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setChangingPassword(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(payload?.error ?? "Unable to change password");
        return;
      }
      const signInResult = await signIn("credentials", {
        username: user.username,
        password: newPassword,
        redirect: false,
      });
      if (!signInResult || signInResult.error) {
        toast.success("Password changed. Please sign in again.");
        router.push("/login");
        router.refresh();
        return;
      }
      toast.success("Password changed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      router.refresh();
    } catch {
      toast.error("Something went wrong, please try again.");
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <header className="mb-4 space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Account details
          </h2>
          <p className="text-xs text-muted-foreground">
            Your username and role are managed by an admin. Update your display
            name below.
          </p>
        </header>

        <form className="space-y-4" onSubmit={handleSaveName}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ReadOnlyField label="Username" value={`@${user.username}`} />
            <ReadOnlyField label="Role" value={ROLE_LABELS[user.role] ?? user.role} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-name" className="text-xs font-semibold">
              Display name
            </Label>
            <Input
              id="profile-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              maxLength={120}
              required
              className="h-11"
            />
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="success"
              disabled={savingName}
              className="h-10 px-4 text-sm font-semibold"
            >
              {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {savingName ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <header className="mb-4 space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Change password
          </h2>
          <p className="text-xs text-muted-foreground">
            Enter your current password and a new one. You stay signed in after
            a successful change.
          </p>
        </header>

        <form className="space-y-4" onSubmit={handleChangePassword}>
          <div className="space-y-1.5">
            <Label
              htmlFor="profile-current-password"
              className="text-xs font-semibold"
            >
              Current password
            </Label>
            <Input
              id="profile-current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
              className="h-11"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="profile-new-password"
                className="text-xs font-semibold"
              >
                New password
              </Label>
              <Input
                id="profile-new-password"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                required
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="profile-confirm-password"
                className="text-xs font-semibold"
              >
                Confirm new password
              </Label>
              <Input
                id="profile-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                required
                className="h-11"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="success"
              disabled={changingPassword}
              className="h-10 px-4 text-sm font-semibold"
            >
              {changingPassword ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {changingPassword ? "Changing password..." : "Change password"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-slate-700">{label}</p>
      <p className="flex h-11 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900">
        {value}
      </p>
    </div>
  );
}
