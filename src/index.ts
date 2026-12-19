// Public API of ma-phone. See SPEC.md.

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

const COUNTRY = "212";

// Longest alternatives first so "téléphone" is not cut short at "tél".
const LABEL =
  /^(?:t[eé]l[eé]phone|t[eé]l|phone|gsm|mobile|portable|الهاتف|هاتف)\s*[:.]?\s*/iu;

// Separators allowed between digits (any whitespace, including NBSP and tabs).
const SEPARATOR = /[\s.\-/()]/u;

const fail = (error: ErrorCode): Result => ({ ok: false, error });

/** Map Arabic-Indic (U+0660–0669) and Eastern Arabic-Indic (U+06F0–06F9) digits to ASCII. */
function toAsciiDigits(s: string): string {
  return s.replace(/[٠-٩۰-۹]/gu, (c) => {
    const code = c.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

export function normalise(input: string): Result {
  if (typeof input !== "string") return fail("EMPTY");

  let s = input.normalize("NFC").trim();
  if (s === "") return fail("EMPTY");

  s = toAsciiDigits(s.replace(LABEL, ""));

  // Character check: digits, separators, and at most one "+" that comes
  // before any digit (it may follow an opening parenthesis or spaces: "(+212)").
  let digits = "";
  let hasPlus = false;
  for (const c of s) {
    if (c >= "0" && c <= "9") {
      digits += c;
    } else if (c === "+") {
      if (hasPlus || digits !== "") return fail("INVALID_CHARACTERS");
      hasPlus = true;
    } else if (!SEPARATOR.test(c)) {
      return fail("INVALID_CHARACTERS");
    }
  }
  if (digits === "") return fail(hasPlus ? "TOO_SHORT" : "EMPTY");

  // Reduce to the national significant number (should be 9 digits).
  let national: string;
  if (hasPlus || digits.startsWith("00")) {
    const intl = hasPlus ? digits : digits.slice(2);
    if (!intl.startsWith(COUNTRY)) {
      // A prefix of "212" (e.g. "+21") is just incomplete.
      return COUNTRY.startsWith(intl) ? fail("TOO_SHORT") : fail("NOT_MOROCCAN");
    }
    national = stripTrunkZero(intl.slice(COUNTRY.length));
  } else if (digits.startsWith(COUNTRY)) {
    national = stripTrunkZero(digits.slice(COUNTRY.length));
  } else if (digits.startsWith("0")) {
    national = digits.slice(1);
  } else {
    // No trunk 0 and no country code.
    if (digits.length < 10) return fail("TOO_SHORT");
    if (digits.length > 10) return fail("TOO_LONG");
    return fail("UNKNOWN_PREFIX");
  }

  if (national.length < 9) return fail("TOO_SHORT");
  if (national.length > 9) return fail("TOO_LONG");

  const first = national[0];
  if (first === "6" || first === "7") return { ok: true, number: `+${COUNTRY}${national}`, kind: "mobile" };
  if (first === "5") return { ok: true, number: `+${COUNTRY}${national}`, kind: "landline" };
  return fail("UNKNOWN_PREFIX");
}

/** Drop the trunk 0 people often keep after the country code: "+212 0612345678". */
function stripTrunkZero(rest: string): string {
  return rest.startsWith("0") ? rest.slice(1) : rest;
}

export type FormatStyle = "international" | "national";

export type Formatted = { ok: true; text: string } | { ok: false; error: ErrorCode };

/**
 * Write a Moroccan number the way people read it, grouped in pairs.
 * format("0612345678")             → "+212 6 12 34 56 78"
 * format("0612345678", "national") → "06 12 34 56 78"
 */
export function format(input: string, style: FormatStyle = "international"): Formatted {
  if (style !== "international" && style !== "national") {
    throw new TypeError(`format: unknown style ${JSON.stringify(style)}, expected "international" or "national"`);
  }
  const result = normalise(input);
  if (!result.ok) return result;

  const national = result.number.slice(1 + COUNTRY.length); // 9 digits
  const pairs = national.slice(1).match(/\d\d/g)!.join(" ");
  if (style === "national") return { ok: true, text: `0${national[0]} ${pairs}` };
  return { ok: true, text: `+${COUNTRY} ${national[0]} ${pairs}` };
}
