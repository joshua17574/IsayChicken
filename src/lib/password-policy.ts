export const BCRYPT_ROUNDS = 12;

const PASSWORD_MIN_LENGTH = 3;

const PASSWORD_POLICY_MESSAGE =
  `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;

export function validatePasswordPolicy(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return PASSWORD_POLICY_MESSAGE;
  return null;
}

export function assertPasswordPolicy(password: string) {
  const error = validatePasswordPolicy(password);
  if (error) throw new Error(error);
}
