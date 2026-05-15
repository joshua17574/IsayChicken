import { describe, it, expect } from "vitest";
import {
  ROLES,
  ROLE_LABELS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_TYPES,
  ORDER_TYPE_LABELS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUSES,
  INVENTORY_ACTIONS,
  DEFAULT_CATEGORIES,
  BUSINESS,
} from "../constants";

describe("constant arrays are non-empty and unique", () => {
  const checks: Array<[string, readonly string[]]> = [
    ["ROLES", ROLES],
    ["ORDER_STATUSES", ORDER_STATUSES],
    ["ORDER_TYPES", ORDER_TYPES],
    ["PAYMENT_METHODS", PAYMENT_METHODS],
    ["PAYMENT_STATUSES", PAYMENT_STATUSES],
    ["INVENTORY_ACTIONS", INVENTORY_ACTIONS],
    ["DEFAULT_CATEGORIES", DEFAULT_CATEGORIES],
  ];

  for (const [name, arr] of checks) {
    it(`${name} is non-empty`, () => {
      expect(arr.length).toBeGreaterThan(0);
    });
    it(`${name} has unique entries`, () => {
      expect(new Set(arr).size).toBe(arr.length);
    });
  }
});

describe("label maps cover every enum value", () => {
  it("ROLE_LABELS has a label for every role", () => {
    for (const role of ROLES) {
      expect(ROLE_LABELS[role]).toBeTruthy();
    }
  });

  it("ORDER_STATUS_LABELS has a label for every status", () => {
    for (const status of ORDER_STATUSES) {
      expect(ORDER_STATUS_LABELS[status]).toBeTruthy();
    }
  });

  it("ORDER_TYPE_LABELS has a label for every type", () => {
    for (const type of ORDER_TYPES) {
      expect(ORDER_TYPE_LABELS[type]).toBeTruthy();
    }
  });

  it("PAYMENT_METHOD_LABELS has a label for every method", () => {
    for (const method of PAYMENT_METHODS) {
      expect(PAYMENT_METHOD_LABELS[method]).toBeTruthy();
    }
  });
});

describe("BUSINESS defaults", () => {
  it("has a positive default tax percent in plausible PH range", () => {
    expect(BUSINESS.defaultTaxPercent).toBeGreaterThanOrEqual(0);
    expect(BUSINESS.defaultTaxPercent).toBeLessThanOrEqual(20);
  });

  it("has a non-negative default low stock threshold", () => {
    expect(BUSINESS.defaultLowStock).toBeGreaterThanOrEqual(0);
  });

  it("uses the peso currency symbol", () => {
    expect(BUSINESS.currencySymbol).toBe("₱");
  });

  it("has a non-empty business name and receipt footer", () => {
    expect(BUSINESS.name.length).toBeGreaterThan(0);
    expect(BUSINESS.receiptFooter.length).toBeGreaterThan(0);
  });
});

describe("role hierarchy contains expected roles", () => {
  it("includes admin, manager, cashier, kitchen", () => {
    expect(ROLES).toEqual(
      expect.arrayContaining(["admin", "manager", "cashier", "kitchen"]),
    );
  });
});

describe("payment methods include the configured options", () => {
  it("supports cash, gcash, card, and split", () => {
    expect(PAYMENT_METHODS).toEqual(
      expect.arrayContaining(["cash", "gcash", "card", "split"]),
    );
  });
});
