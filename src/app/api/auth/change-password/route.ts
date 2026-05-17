import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import {
  BCRYPT_ROUNDS,
  validatePasswordPolicy,
} from "@/lib/password-policy";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import User from "@/models/User";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().superRefine((password, ctx) => {
    const error = validatePasswordPolicy(password);
    if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: error });
  }),
});

export async function POST(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await checkRateLimit({ key: rateLimitKey("change-password", currentUser.id), limit: 5, windowMs: 60_000 });
  if (!limited.allowed) {
    return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid password payload" }, { status: 400 });
  }

  await dbConnect();
  const user = await User.findById(currentUser.id);
  if (!user || !user.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentPasswordMatches = await bcrypt.compare(
    parsed.data.currentPassword,
    user.passwordHash,
  );
  if (!currentPasswordMatches) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
  }

  user.passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS);
  // forcePasswordChange is canonical; the schema's pre-save hook keeps the
  // deprecated passwordChangeRequired in sync for legacy callers.
  user.forcePasswordChange = false;
  user.passwordChangedAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  await user.save();

  return NextResponse.json({ ok: true });
}
