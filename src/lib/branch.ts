import { cookies } from "next/headers";

export const DEFAULT_BRANCH_ID = "main";
export const BRANCH_COOKIE = "isay_branch";

export type BranchContext = {
  branchId: string;
  name: string;
};

export async function getActiveBranchId() {
  const cookieStore = await cookies();
  return cookieStore.get(BRANCH_COOKIE)?.value || DEFAULT_BRANCH_ID;
}

export function branchFilter(branchId: string) {
  return { branchId };
}
