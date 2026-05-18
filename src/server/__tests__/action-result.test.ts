import { describe, expect, it } from "vitest";

import {
  actionError,
  actionErrorFrom,
  actionOk,
  statusFromError,
} from "@/server/action-result";

describe("ActionResult helpers", () => {
  it("wraps a successful payload", () => {
    expect(actionOk({ id: "1" })).toEqual({ ok: true, data: { id: "1" } });
    expect(actionOk(undefined)).toEqual({ ok: true, data: undefined });
  });

  it("wraps an error message", () => {
    expect(actionError("nope")).toEqual({ ok: false, error: "nope" });
  });

  it("derives a typed error from an Error instance", () => {
    expect(actionErrorFrom(new Error("boom"), "fallback")).toEqual({
      ok: false,
      error: "boom",
    });
  });

  it("falls back when the thrown value has no usable message", () => {
    expect(actionErrorFrom(new Error(""), "fallback")).toEqual({
      ok: false,
      error: "fallback",
    });
    expect(actionErrorFrom("string error", "fallback")).toEqual({
      ok: false,
      error: "fallback",
    });
    expect(actionErrorFrom(undefined, "fallback")).toEqual({
      ok: false,
      error: "fallback",
    });
  });

  it("statusFromError mirrors actionErrorFrom for void-returning actions", () => {
    expect(statusFromError(new Error("boom"), "fallback")).toEqual({
      ok: false,
      error: "boom",
    });
    expect(statusFromError(null, "fallback")).toEqual({
      ok: false,
      error: "fallback",
    });
  });
});
