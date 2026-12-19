// PreToolUse hook for one subagent: file tools may only write paths matching the regex given as argv[2].
// Usage in agent frontmatter: node "$CLAUDE_PROJECT_DIR/.claude/hooks/only-paths.js" '^tests/'
import path from "node:path";
const allowed = new RegExp(process.argv[2]);
let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let input;
  try { input = JSON.parse(raw); } catch { return deny("only-paths: could not read the tool call."); }
  const file = input.tool_input?.file_path || input.tool_input?.notebook_path || "";
  const rel = path.relative(process.env.CLAUDE_PROJECT_DIR || input.cwd || ".", path.resolve(file)).split(path.sep).join("/");
  if (rel.startsWith("..") || !allowed.test(rel)) {
    deny(`This agent may only write paths matching ${allowed}; "${rel}" is not one.`);
  }
});
function deny(reason) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }));
}
