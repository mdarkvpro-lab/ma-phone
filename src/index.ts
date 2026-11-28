// Public API of ma-phone. See SPEC.md. Implementation comes after the tests are locked.

export type ErrorCode =
  | "EMPTY"
  | "INVALID_CHARACTERS"
  | "TOO_SHORT"
  | "TOO_LONG"
  | "NOT_MOROCCAN"
  | "UNKNOWN_PREFIX";

export type Result =
  | { ok: true; number: string; kind: "mobile" | "landline" }
  | { ok: false; error: ErrorCode };

export function normalise(_input: string): Result {
  throw new Error("not implemented");
}
