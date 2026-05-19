/**
 * Single source of truth for "does this user need to change their password
 * before they can use the app?". `forcePasswordChange` is the only field
 * we read; the legacy `passwordChangeRequired` mirror has been removed.
 */

type PasswordChangeFlagShape = {
  forcePasswordChange?: boolean | null;
};

export function mustChangePassword(
  subject: PasswordChangeFlagShape | null | undefined,
): boolean {
  if (!subject) return false;
  return Boolean(subject.forcePasswordChange);
}
