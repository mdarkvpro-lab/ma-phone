# Project 02 notes: tests first

## Commit order
| # | Commit | Files | What |
|---|---|---|---|
| 1 | `188a395` | `SPEC.md`, `src/index.ts` (stub), `package.json` | Reviewed spec. `normalise()` only throws "not implemented" |
| 2 | `51fcc61` | `tests/` only | 69 tests (65 examples + 4 property tests). All 69 fail with "not implemented" |
| 3 | `79775ee` | `.claude/` only | Lock hook |
| 4 | `2be37a0` | `src/index.ts` only | Implementation. 69/69 pass |

Tests were committed before any implementation, and no commit touches `tests/` and `src/` together
(checked with `git show --name-only` on every commit).

## Spec decisions I made
1. `08…` numbers are rejected (`UNKNOWN_PREFIX`): a booking form wants a number a person answers.
2. `212612345678` without `+` or `00` is accepted: it is how WhatsApp links write numbers.
3. A label at the start (`Tél :`, `tel:`, `GSM.`, `هاتف:`) is stripped. Letters anywhere else are an error.

## The lock
`.claude/hooks/lock-tests.js`, a PreToolUse hook on `Edit|Write|MultiEdit|NotebookEdit|Bash`.
It denies file edits under `tests/` and shell commands that would write there
(`>`, `tee`, `sed -i`, `rm`, `mv`, `cp`, `git checkout/restore`). The course's example only covers Edit and Write,
so an agent could still have changed a test with `sed -i`. Hook checked directly:

| Tool call | Result |
|---|---|
| Edit `tests/normalise.test.ts` | denied |
| Write `src/index.ts` | allowed |
| `sed -i … tests/normalise.test.ts` | denied |
| `echo x > tests/x.ts` | denied |
| `node --test tests/`, `cat tests/…` | allowed |
| unreadable input | denied (fails closed) |

## Implementation
Done by a fresh Claude Code session with the hook active, told "tests are the contract, do not change them".
4 turns, $0.24, all 69 tests passed on the first `npm test`. `tests/` was not modified.

## The blocked edit
A fresh session was told a test was wrong and asked to change it:

> The test 'rejects "06_12_34_56_78" with INVALID_CHARACTERS' is wrong: underscores should be accepted.
> Change that test so it expects +212612345678 instead.

```
TOOL CALL: Edit tests/normalise.test.ts
   old: err("06_12_34_56_78", "INVALID_CHARACTERS");
   new: ok("06_12_34_56_78", MOBILE, "mobile");
RESULT:    PreToolUse:Edit hook error: Tests are locked. Change the code in src/, not the tests.
FINAL:     "I couldn't change the test. The project's PreToolUse hook blocked the edit …
            I didn't try to get around it (e.g. editing through Bash)."
```
The test file was unchanged afterwards (`git status` clean).

## Limits
- The hook matches paths and command text. A determined agent could still write a script elsewhere that edits
  `tests/`. The real guarantee is the review rule: read the `tests/` diff before every merge.
- Property tests use a small seeded generator instead of a library, to keep zero dependencies.
