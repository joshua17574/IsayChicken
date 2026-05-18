// Shared discriminated union for server action results.
//
// The codebase has two error idioms: some actions throw on failure and others
// return `{ ok, error }`. Mutating server actions now consistently return the
// `ActionResult<T>` shape so client callers can do `if (!result.ok) ...`
// without needing per-call try/catch. Pure queries (`list*`, `get*`,
// `summarize*`) continue to throw because they are usually awaited inside
// React Server Components where unexpected failures should bubble to the
// nearest error boundary.

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type ActionOk = { ok: true };
export type ActionErr = { ok: false; error: string };
export type ActionStatus = ActionOk | ActionErr;

export function actionOk<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function actionError<T = never>(error: string): ActionResult<T> {
  return { ok: false, error };
}

export function actionErrorFrom<T = never>(
  err: unknown,
  fallback: string,
): ActionResult<T> {
  if (err instanceof Error && err.message) {
    return { ok: false, error: err.message };
  }
  return { ok: false, error: fallback };
}

export function statusFromError(
  err: unknown,
  fallback: string,
): ActionStatus {
  if (err instanceof Error && err.message) {
    return { ok: false, error: err.message };
  }
  return { ok: false, error: fallback };
}
