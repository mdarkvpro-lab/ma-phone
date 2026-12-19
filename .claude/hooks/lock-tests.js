// PreToolUse hook: the tests are the contract, so no agent edit may touch tests/.
// Covers file tools (Edit, Write, MultiEdit, NotebookEdit) and shell commands that write to tests/.
// To change a test on purpose: do it yourself, in its own commit, with the reason in the message.
import { execFileSync } from "node:child_process";

let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return deny("lock-tests: could not read the tool call, refusing to be safe.");
  }
  const tool = input.tool_name || "";
  const args = input.tool_input || {};
  const inTests = (p) => /(^|[\\/])tests?[\\/]/.test(p || "");

  if (["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(tool)) {
    // The test-writer subagent may create NEW test files. Committed ones stay locked for everyone.
    if (input.agent_type === "test-writer" && inTests(args.file_path) && !isCommitted(args.file_path)) return;
    if (inTests(args.file_path) || inTests(args.notebook_path)) {
      return deny("Tests are locked. Change the code in src/, not the tests.");
    }
  }
  if (tool === "Bash") {
    const cmd = args.command || "";
    const isTestsPath = (p) => /(^|[\\/])tests?([\\/]|$)/.test(p);
    // A redirect counts only when its target is in tests/ (2>&1, => and > /tmp/x do not).
    const redirect = /(?<![=-])(?:&>>?|>\||\d*>>?)\s*['"]?([^\s'";&|<>]+)/g;
    const redirectsIntoTests = [...cmd.matchAll(redirect)].some((m) => isTestsPath(m[1]));
    const writes = /\btee\b|\bsed\b[^|;&]*\s-[a-zA-Z]*i|\bperl\b[^|;&]*\s-[a-zA-Z]*i|\brm\b|\bmv\b|\bcp\b|\btruncate\b|\bgit\s+(checkout|restore|rm|mv)\b/;
    const namesTests = /(^|[\s'"=\\/])tests?([\\/]|$|[\s'";&|)])/.test(cmd);
    const cdIntoTests = /\bcd\s+['"]?(\S*[\\/])?tests?([\\/'"]|\s|$|[;&|])/.test(cmd);
    if (redirectsIntoTests || ((namesTests || cdIntoTests) && writes.test(cmd)) || (cdIntoTests && /\d*>/.test(cmd))) {
      return deny("Tests are locked. This shell command would change tests/. Change the code in src/ instead.");
    }
  }
});

function isCommitted(file) {
  try {
    execFileSync("git", ["ls-files", "--error-unmatch", file], { cwd: process.env.CLAUDE_PROJECT_DIR || ".", stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function deny(reason) {
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason },
  }));
}
