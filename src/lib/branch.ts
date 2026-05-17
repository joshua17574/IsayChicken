import { cookies } from "next/headers";

import { getCurrentUser } from "@/lib/auth";

export const DEFAULT_BRANCH_ID = "main";
export const BRANCH_COOKIE = "isay_branch";

export type BranchContext = {
  branchId: string;
  name: string;
};

type BranchAccessSubject = {
  role?: string;
  branchId?: string | null;
  allowedBranchIds?: string[] | null;
};

/**
 * Returns true iff `subject` is allowed to act in `branchId`. Admins implicitly
 * have access to every active branch. Other roles must either have `branchId`
 * as their home branch or have it explicitly listed in `allowedBranchIds`.
 */
export function canActInBranch(
  subject: BranchAccessSubject | null | undefined,
  branchId: string,
): boolean {
  if (!subject) return false;
  if (subject.role === "admin") return true;
  if ((subject.branchId ?? DEFAULT_BRANCH_ID) === branchId) return true;
  return (subject.allowedBranchIds ?? []).includes(branchId);
}

/**
 * Resolves the branch the current request acts in. The branch cookie is
 * advisory only — it must be validated against the signed-in user's
 * permissions. A signed-out request gets the default branch (it's a
 * placeholder; protected routes reject before this matters). A signed-in
 * request that asks for a branch they aren't allowed to act in is silently
 * collapsed to their home branch — never to whatever the cookie said.
 */
export async function getActiveBranchId(): Promise<string> {
  const cookieStore = await cookies();
  const requested = cookieStore.get(BRANCH_COOKIE)?.value;

  const user = await getCurrentUser();
  if (!user) return requested || DEFAULT_BRANCH_ID;

  const home = user.branchId || DEFAULT_BRANCH_ID;
  if (!requested) return home;
  if (canActInBranch(user, requested)) return requested;
  return home;
}

export function branchFilter(branchId: string) {
  return { branchId };
}
