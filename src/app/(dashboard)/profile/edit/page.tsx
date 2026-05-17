import { UserCircle2 } from "lucide-react";
import { redirect } from "next/navigation";

import { MyProfileForm } from "@/components/profile/my-profile-form";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProfileEditPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
          <UserCircle2 className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Edit profile
          </h1>
          <p className="text-sm text-muted-foreground">
            Update your display name or change your account password.
          </p>
        </div>
      </div>

      <MyProfileForm
        user={{
          id: user.id,
          name: user.name,
          username: user.username,
          role: user.role,
        }}
      />
    </div>
  );
}
