#!/bin/sh
# A disposable extension invokes the actual commands across two VS Code launches.
set -eu
cd "$(dirname "$0")/.."
root=$(mktemp -d /private/tmp/project-mark-test.XXXXXXXX)
runner="$root/extensions/local-preview.mark-test-0.0.1"
target_id=$(node -p 'const p = require("./package.json"); `${p.publisher}.${p.name}`')
target="$root/extensions/$target_id-$(node -p 'require("./package.json").version')"
mkdir -p "$root/repo" "$root/user/User" "$runner" "$target"
printf '%s\n' '{"telemetry.telemetryLevel":"off","update.mode":"none","extensions.autoCheckUpdates":false,"security.workspace.trust.enabled":true,"security.workspace.trust.startupPrompt":"never"}' > "$root/user/User/settings.json"
cp -R extension.js package.json marks.js symbols.json icons "$target/"
cp test/host.js "$runner/"
cp marks.js symbols.json "$runner/"
printf '"%s"\n' "$target_id" > "$runner/target.json"
cat > "$runner/package.json" <<'JSON'
{"name":"mark-test","publisher":"local-preview","version":"0.0.1","engines":{"vscode":"^1.85.0"},"main":"./host.js","activationEvents":["onStartupFinished"],"capabilities":{"untrustedWorkspaces":{"supported":true}}}
JSON
echo "Test directory $root"
for run in 1 2; do
  "$1" --wait --user-data-dir="$root/user" --extensions-dir="$root/extensions" --skip-welcome --skip-release-notes "$root/repo" > "$root/run-$run.log" 2>&1
  if test -f "$root/error"; then cat "$root/error"; exit 1; fi
  cat "$root/result"
  test -z "$(ls -A "$root/repo")"
  test -z "$(find "$root/user" -name '*.code-workspace')"
done
grep -q 'complete' "$root/result"
