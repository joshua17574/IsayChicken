import { NextRequest, NextResponse } from "next/server";

import { canAccess, getCurrentUser } from "@/lib/auth";
import { BRANCH_COOKIE, canActInBranch } from "@/lib/branch";
import { dbConnect } from "@/lib/mongodb";
import Branch from "@/models/Branch";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !canAccess(user.role, ["admin", "manager"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const branchId = typeof body?.branchId === "string" ? body.branchId.trim() : "";
  if (!branchId) return NextResponse.json({ error: "Branch is required" }, { status: 400 });

  if (!canActInBranch(user, branchId)) {
    return NextResponse.json({ error: "Forbidden for this branch" }, { status: 403 });
  }

  await dbConnect();
  const branch = await Branch.findOne({ branchId, active: true }).lean();
  if (!branch) return NextResponse.json({ error: "Branch not found" }, { status: 404 });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(BRANCH_COOKIE, branchId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
