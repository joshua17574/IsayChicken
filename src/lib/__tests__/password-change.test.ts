import { describe, expect, it } from "vitest";

import { mustChangePassword } from "@/lib/password-change";

describe("mustChangePassword", () => {
  it("returns false when subject is nullish", () => {
    expect(mustChangePassword(null)).toBe(false);
    expect(mustChangePassword(undefined)).toBe(false);
  });

  it("returns false when forcePasswordChange is falsy", () => {
    expect(mustChangePassword({ forcePasswordChange: false })).toBe(false);
    expect(mustChangePassword({ forcePasswordChange: null })).toBe(false);
    expect(mustChangePassword({})).toBe(false);
  });

  it("returns true when forcePasswordChange is true", () => {
    expect(mustChangePassword({ forcePasswordChange: true })).toBe(true);
  });

  it("ignores the legacy passwordChangeRequired property entirely", () => {
    // Legacy callers may still pass this property; the new helper must not
    // consult it. Cast through unknown so TS doesn't complain.
    const legacy = { passwordChangeRequired: true } as unknown as Parameters<
      typeof mustChangePassword
    >[0];
    expect(mustChangePassword(legacy)).toBe(false);
  });
});
