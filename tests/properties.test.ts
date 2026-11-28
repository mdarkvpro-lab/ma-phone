// Property-based tests (stretch goal): random valid and random junk inputs.
// Seeded so a failure can be reproduced. These tests are locked too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalise } from "../src/index.ts";

let seed = 20261128;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)];
const digits = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 10)).join("");

const AR = "٠١٢٣٤٥٦٧٨٩";
const PREFIXES = ["0", "+212", "00212", "212", "+212 0", "(+212) "] as const;
const SEPARATORS = ["", " ", ".", "-", "/", " "] as const;

/** A random valid national number (9 digits) written in a random accepted way. */
function randomWritten(): { written: string; expected: string } {
  const national = pick(["5", "6", "7"]) + digits(8);
  const sep = pick(SEPARATORS);
  const groups = [national.slice(0, 1), national.slice(1, 3), national.slice(3, 5), national.slice(5, 7), national.slice(7)];
  let written = pick(PREFIXES) + groups.join(sep);
  if (rand() < 0.2) written = [...written].map((c) => (/\d/.test(c) ? AR[+c] : c)).join("");
  if (rand() < 0.2) written = `  ${written}  `;
  return { written, expected: `+212${national}` };
}

test("any valid number, however written, normalises to +212 and its 9 digits", () => {
  for (let i = 0; i < 500; i++) {
    const { written, expected } = randomWritten();
    const r = normalise(written);
    assert.ok(r.ok, `${JSON.stringify(written)} → ${JSON.stringify(r)}`);
    assert.equal(r.number, expected, JSON.stringify(written));
  }
});

test("normalising twice gives the same result as normalising once", () => {
  for (let i = 0; i < 500; i++) {
    const once = normalise(randomWritten().written);
    assert.ok(once.ok);
    assert.deepEqual(normalise(once.number), once);
  }
});

test("every success matches ^\\+212[5-7]\\d{8}$ and the kind matches the first digit", () => {
  for (let i = 0; i < 500; i++) {
    const r = normalise(randomWritten().written);
    assert.ok(r.ok);
    assert.match(r.number, /^\+212[5-7]\d{8}$/);
    assert.equal(r.kind, r.number[4] === "5" ? "landline" : "mobile");
  }
});

test("never throws on random junk, and always returns ok or a known error", () => {
  const alphabet = "0123456789+ .-/()abcZ#_ \t٠٦" as const;
  const known = new Set(["EMPTY", "INVALID_CHARACTERS", "TOO_SHORT", "TOO_LONG", "NOT_MOROCCAN", "UNKNOWN_PREFIX"]);
  for (let i = 0; i < 2000; i++) {
    const len = Math.floor(rand() * 25);
    const s = Array.from({ length: len }, () => pick([...alphabet])).join("");
    const r = normalise(s);
    assert.ok(r.ok ? /^\+212[5-7]\d{8}$/.test(r.number) : known.has(r.error), `${JSON.stringify(s)} → ${JSON.stringify(r)}`);
  }
});
