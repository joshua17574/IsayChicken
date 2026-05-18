import type { UserDoc } from "@/models/User";
import type { SerializedUser } from "@/types";

import { id } from "./common";

export function serializeUser(doc: UserDoc): SerializedUser {
  return {
    id: id(doc._id),
    name: doc.name,
    username: doc.username,
    role: doc.role,
    active: doc.active,
    branchId: doc.branchId ?? "main",
    allowedBranchIds: Array.isArray(doc.allowedBranchIds)
      ? doc.allowedBranchIds.filter((b): b is string => typeof b === "string")
      : [],
    createdAt: doc.createdAt.toISOString(),
  };
}
