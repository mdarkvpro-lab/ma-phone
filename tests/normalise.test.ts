// Contract for normalise(), written from SPEC.md before the implementation.
// These tests are locked: change the code, not the tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalise, type ErrorCode } from "../src/index.ts";

const MOBILE = "+212612345678";

function ok(input: string, number: string, kind: "mobile" | "landline") {
  test(`accepts ${JSON.stringify(input)} → ${number} (${kind})`, () => {
    assert.deepEqual(normalise(input), { ok: true, number, kind });
  });
}

function err(input: unknown, error: ErrorCode) {
  test(`rejects ${JSON.stringify(input)} with ${error}`, () => {
    assert.deepEqual(normalise(input as string), { ok: false, error });
  });
}

// 1-5. Ways of writing the same mobile number
ok("0612345678", MOBILE, "mobile");
ok("+212612345678", MOBILE, "mobile");
ok("00212612345678", MOBILE, "mobile");
ok("212612345678", MOBILE, "mobile");
ok("+212 0612345678", MOBILE, "mobile");
ok("002120612345678", MOBILE, "mobile");
ok("2120612345678", MOBILE, "mobile");

// 6. Separators
ok("06 12 34 56 78", MOBILE, "mobile");
ok("06.12.34.56.78", MOBILE, "mobile");
ok("06-12-34-56-78", MOBILE, "mobile");
ok("06/12/34/56/78", MOBILE, "mobile");
ok("+212 6 12 34 56 78", MOBILE, "mobile");
ok("(+212) 6 12 34 56 78", MOBILE, "mobile");
ok("(0)6 12 34 56 78", MOBILE, "mobile");
ok("+212 (0) 6-12.34 56/78", MOBILE, "mobile");

// 7. Surrounding whitespace
ok("  0612345678  ", MOBILE, "mobile");
ok("\t0612345678\n", MOBILE, "mobile");
ok(" 06 12 34 56 78 ", MOBILE, "mobile");

// 8. Labels at the start are stripped
ok("Tél : 06 12 34 56 78", MOBILE, "mobile");
ok("tel:+212612345678", MOBILE, "mobile");
ok("TEL: 0612345678", MOBILE, "mobile");
ok("Telephone 0612345678", MOBILE, "mobile");
ok("Téléphone: 0612345678", MOBILE, "mobile");
ok("Phone: +212 6 12 34 56 78", MOBILE, "mobile");
ok("GSM. 0612345678", MOBILE, "mobile");
ok("Mobile : 0612345678", MOBILE, "mobile");
ok("Portable: 06 12 34 56 78", MOBILE, "mobile");
ok("هاتف: 0612345678", MOBILE, "mobile");
ok("الهاتف 0612345678", MOBILE, "mobile");

// 9. Arabic digits
ok("٠٦١٢٣٤٥٦٧٨", MOBILE, "mobile");
ok("۰۶۱۲۳۴۵۶۷۸", MOBILE, "mobile");
ok("+٢١٢ ٦ ١٢ ٣٤ ٥٦ ٧٨", MOBILE, "mobile");

// Kinds
ok("0712345678", "+212712345678", "mobile");
ok("+212 7 00 11 22 33", "+212700112233", "mobile");
ok("0522123456", "+212522123456", "landline");
ok("05 37 12 34 56", "+212537123456", "landline");

// Errors: empty
err("", "EMPTY");
err("   ", "EMPTY");
err(" \t", "EMPTY");
err(null, "EMPTY");
err(undefined, "EMPTY");
err(612345678, "EMPTY");

// Errors: characters
err("06 12 AB 56 78", "INVALID_CHARACTERS");
err("0612345678 ext 12", "INVALID_CHARACTERS");
err("0612345678 tel", "INVALID_CHARACTERS");
err("06+12345678", "INVALID_CHARACTERS");
err("++212612345678", "INVALID_CHARACTERS");
err("06_12_34_56_78", "INVALID_CHARACTERS");
err("06#12345678", "INVALID_CHARACTERS");

// Errors: length
err("061234567", "TOO_SHORT");
err("06 12 34", "TOO_SHORT");
err("+212 6123", "TOO_SHORT");
err("06123456789", "TOO_LONG");
err("+2126123456789", "TOO_LONG");
err("0612345678 0612345678", "TOO_LONG");

// Errors: other countries
err("+33612345678", "NOT_MOROCCAN");
err("0033612345678", "NOT_MOROCCAN");
err("+1 202 555 0123", "NOT_MOROCCAN");
err("+213 5 51 23 45 67", "NOT_MOROCCAN");
err("0012345678", "NOT_MOROCCAN"); // 00 + 1… is the international prefix for +1, not a Moroccan number

// Errors: prefix not allowed
err("0312345678", "UNKNOWN_PREFIX");
err("0412345678", "UNKNOWN_PREFIX");
err("0801234567", "UNKNOWN_PREFIX");
err("+212 8 01 23 45 67", "UNKNOWN_PREFIX");
err("0912345678", "UNKNOWN_PREFIX");
