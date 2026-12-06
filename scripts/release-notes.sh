#!/usr/bin/env bash
# Write structured release notes from the commits since the last tag.
# Usage: scripts/release-notes.sh [since-ref]   → prints {"features":[],"fixes":[],"breaking":[]}
set -euo pipefail

since="${1:-$(git describe --tags --abbrev=0 2>/dev/null || true)}"
range="${since:+$since..}HEAD"
log=$(git log --no-merges --format='- %h %s%n%b' "$range")
if [ -z "$log" ]; then
  echo '{"features":[],"fixes":[],"breaking":[]}'
  exit 0
fi

schema='{
  "type": "object",
  "additionalProperties": false,
  "required": ["features", "fixes", "breaking"],
  "properties": {
    "features": {"type": "array", "items": {"type": "string"}},
    "fixes":    {"type": "array", "items": {"type": "string"}},
    "breaking": {"type": "array", "items": {"type": "string"}}
  }
}'

prompt="Write release notes for these commits (range ${range}).
Sort each user-visible change into exactly one list: features (new behaviour), fixes (bug fixes), breaking
(anything that changes the public API or an existing result, so callers must update). One short plain-English
sentence per item, no commit hashes. Skip pure chores (docs, tests, tooling) unless they change behaviour.

Commits:
${log}"

claude -p "$prompt" --output-format json --json-schema "$schema" --tools "" --no-session-persistence < /dev/null \
  | node -e '
    let raw = ""; process.stdin.on("data", c => raw += c).on("end", () => {
      const r = JSON.parse(raw);
      const out = r.structured_output;
      if (r.is_error || !out) { console.error("release-notes: no structured output:", r.result ?? raw); process.exit(1); }
      const keys = ["features", "fixes", "breaking"];
      const valid = Object.keys(out).sort().join() === [...keys].sort().join()
        && keys.every(k => Array.isArray(out[k]) && out[k].every(x => typeof x === "string"));
      if (!valid) { console.error("release-notes: output does not match the schema:", JSON.stringify(out)); process.exit(1); }
      console.log(JSON.stringify(out, null, 2));
    });'
