// Contract for format(), written from SPEC.md "format() — display form".
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { format, normalise, type FormatStyle } from "../src/index.ts";

const STYLES: FormatStyle[] = ["international", "national"];
const VALID = ["0612345678", "+212 6 12 34 56 78", "0712345678", "0522123456", "Tél : 05 37 12 34 56"];
const INVALID = ["+33 6 12 34 56 78", "", "0612345", "0312345678", "06 12 AB 56 78"];

describe("format(): spec examples", () => {
  test("mobile, default style is international", () => {
    assert.deepEqual(format("0612345678"), { ok: true, text: "+212 6 12 34 56 78" });
  });

  test("mobile, international", () => {
    assert.deepEqual(format("0612345678", "international"), { ok: true, text: "+212 6 12 34 56 78" });
  });

  test("mobile, national", () => {
    assert.deepEqual(format("0612345678", "national"), { ok: true, text: "06 12 34 56 78" });
  });

  test("landline, default style is international", () => {
    assert.deepEqual(format("0522123456"), { ok: true, text: "+212 5 22 12 34 56" });
  });

  test("landline, national", () => {
    assert.deepEqual(format("0522123456", "national"), { ok: true, text: "05 22 12 34 56" });
  });
});

describe("format(): errors pass through from normalise()", () => {
  for (const input of INVALID) {
    test(`format(${JSON.stringify(input)}) equals normalise(${JSON.stringify(input)})`, () => {
      const expected = normalise(input);
      assert.equal(expected.ok, false); // guard: the input really is invalid
      assert.deepEqual(format(input), expected);
    });
  }
});

describe("format(): properties", () => {
  for (const style of STYLES) {
    for (const input of VALID) {
      test(`idempotent with style ${style}: ${JSON.stringify(input)}`, () => {
        const once = format(input, style);
        assert.ok(once.ok, `expected ${JSON.stringify(input)} to format`);
        if (!once.ok) return;
        const twice = format(once.text, style);
        assert.ok(twice.ok);
        if (!twice.ok) return;
        assert.equal(twice.text, once.text);
      });

      test(`round-trip with style ${style}: normalise(format(x).text) equals normalise(x) for ${JSON.stringify(input)}`, () => {
        const formatted = format(input, style);
        assert.ok(formatted.ok, `expected ${JSON.stringify(input)} to format`);
        if (!formatted.ok) return;
        assert.deepEqual(normalise(formatted.text), normalise(input));
      });
    }
  }
});

// Decision by the user, not yet in SPEC.md: an unknown style throws a TypeError.
// These tests are INTENTIONALLY FAILING until format() validates `style`
// (the current code silently falls back to "international").
describe("format(): unknown style throws TypeError (pending spec update)", () => {
  test('style "National" (wrong case) throws TypeError', () => {
    assert.throws(() => format("0612345678", "National" as any), TypeError);
  });

  test("style null throws TypeError", () => {
    assert.throws(() => format("0612345678", null as any), TypeError);
  });
});
