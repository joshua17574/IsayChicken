export const BCRYPT_ROUNDS = 12;
export const PASSWORD_MIN_LENGTH = 12;

const PASSWORD_POLICY_MESSAGE =
  "Password must be at least 12 characters and include uppercase, lowercase, number, and symbol characters.";

export function validatePasswordPolicy(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return PASSWORD_POLICY_MESSAGE;
  if (!/[a-z]/.test(password)) return PASSWORD_POLICY_MESSAGE;
  if (!/[A-Z]/.test(password)) return PASSWORD_POLICY_MESSAGE;
  if (!/[0-9]/.test(password)) return PASSWORD_POLICY_MESSAGE;
  if (!/[^A-Za-z0-9]/.test(password)) return PASSWORD_POLICY_MESSAGE;
  return null;
}

export function assertPasswordPolicy(password: string) {
  const error = validatePasswordPolicy(password);
  if (error) throw new Error(error);
}

export const passwordPolicyDescription = PASSWORD_POLICY_MESSAGE;
