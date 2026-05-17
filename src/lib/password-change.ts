/**
 * Single source of truth for "does this user need to change their password
 * before they can use the app?". Historically the codebase tracked this on
 * two fields (`forcePasswordChange` and `passwordChangeRequired`) that could
 * silently disagree between the JWT and the DB row. All callers now go
 * through this helper so behavior is identical regardless of which legacy
 * field is set.
 */

export type PasswordChangeFlagShape = {
  forcePasswordChange?: boolean | null;
  /** @deprecated kept for legacy DB rows; new code reads forcePasswordChange */
  passwordChangeRequired?: boolean | null;
};

export function mustChangePassword(
  subject: PasswordChangeFlagShape | null | undefined,
): boolean {
  if (!subject) return false;
  return Boolean(subject.forcePasswordChange || subject.passwordChangeRequired);
}
