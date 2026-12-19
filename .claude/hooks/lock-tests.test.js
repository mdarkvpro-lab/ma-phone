// Tests for lock-tests.js. Not part of `npm test` (that runs the contract in tests/ only).
// Run with: node --test .claude/hooks/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";

const hook = path.join(import.meta.dirname, "lock-tests.js");
const project = path.resolve(import.meta.dirname, "..", "..");

function run(input) {
  const raw = typeof input === "string" ? input : JSON.stringify({ hook_event_name: "PreToolUse", cwd: project, ...input });
  const r = spawnSync(process.execPath, [hook], { input: raw, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: project } });
  assert.equal(r.status, 0, `hook exited ${r.status}: ${r.stderr}`);
  const out = r.stdout.trim();
  if (!out) return "allow";
  return JSON.parse(out).hookSpecificOutput.permissionDecision;
}
const bash = (command) => run({ tool_name: "Bash", tool_input: { command } });

// Finding #5: a ">" that does not redirect into tests/ is not a write to tests/.
test("allows a commit whose message names a test file and has a <email> trailer", () => {
  assert.equal(bash('git commit -m "Fix typo in tests/format.test.ts\n\nCo-Authored-By: A <a@b.c>"'), "allow");
});
test("allows running the suite with stderr merged (2>&1)", () => {
  assert.equal(bash("node --test tests/ 2>&1 | tail -n 30"), "allow");
});
test("allows grep for an arrow (=>) in a test file", () => {
  assert.equal(bash("grep -n '=>' tests/format.test.ts"), "allow");
});
test("allows redirecting output of a read of tests/ to a file outside tests/", () => {
  assert.equal(bash("git diff tests/ > /tmp/d.patch"), "allow");
});

// Redirects into tests/ stay blocked, with or without a space (the no-space form is finding #2).
for (const cmd of [
  "echo x > tests/x",
  "echo x >tests/x",
  "echo x >> tests/x",
  "echo x >>tests/x",
  "echo x 2>tests/x",
  "echo x &> tests/x",
  "echo x >| tests/x",
  "echo x > ./tests/x",
  "echo x > 'tests/x'",
  "echo x > /data/projects/ma-phone/tests/x",
]) {
  test(`denies redirect: ${cmd}`, () => assert.equal(bash(cmd), "deny"));
}

// The other write commands still count.
for (const cmd of ["cat a | tee tests/x", "sed -i s/a/b/ tests/x", "rm tests/x", "mv a tests/x", "git checkout -- tests/x"]) {
  test(`denies write: ${cmd}`, () => assert.equal(bash(cmd), "deny"));
}

test("allows a command that neither writes nor names tests/", () => {
  assert.equal(bash("ls src > /tmp/list"), "allow");
});

// Findings #1, #3, #4: bare folder name, a flag before -i, and cd into tests/.
for (const cmd of ["rm -rf tests", "sed -E -i s/a/b/ tests/x", "perl -p -i -e s/a/b/ tests/x", "cd tests && truncate -s0 normalise.test.ts", "cd tests; echo x > a"]) {
  test(`denies write: ${cmd}`, () => assert.equal(bash(cmd), "deny"));
}
test("allows listing and reading tests/", () => {
  assert.equal(bash("ls tests/"), "allow");
  assert.equal(bash("cat tests/format.test.ts | head"), "allow");
});

// File tools.
test("denies Edit of a committed test file", () => {
  const r = run({ tool_name: "Edit", tool_input: { file_path: path.join(project, "tests/normalise.test.ts"), old_string: "a", new_string: "b" } });
  assert.equal(r, "deny");
});
test("allows Write to src/", () => {
  assert.equal(run({ tool_name: "Write", tool_input: { file_path: path.join(project, "src/index.ts"), content: "" } }), "allow");
});
test("denies when the tool call cannot be read", () => {
  assert.equal(run("not json"), "deny");
});
