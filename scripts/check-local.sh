#!/usr/bin/env bash
# Run from a trusted checkout. All reports and tool installations stay outside the source tree.
set -euo pipefail
cd "$(dirname "$0")/.."
base=$(git rev-parse --verify --end-of-options "${1:-origin/develop}^{commit}")
out=$(mktemp -d "${TMPDIR:-/tmp}/wdes-check.XXXXXXXX")
echo "WDES evidence: $out"
tools="$out/tools"
trap 'rm -rf "$tools"' EXIT
manifest=plugins/wdes/skills/wdes/native/Cargo.toml
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$tools/target}"
cli="$CARGO_TARGET_DIR/release/wdes-native"
release=(--release --locked --manifest-path "$manifest")

cargo fmt --manifest-path "$manifest" -- --check
cargo clippy "${release[@]}" --all-targets -- -D warnings
cargo test "${release[@]}"
node --test scripts/*.test.mjs
node scripts/export-skill.mjs --out "$out/portable"

"$cli" --version
if [[ $(uname -s) == Darwin ]]; then
  lipo -verify_arch "$(uname -m)" "$cli"
fi
mkdir "$out/git-only"
ln -s "$(command -v git)" "$out/git-only/git"
(
  export PATH="$out/git-only"
  "$cli" rules validate
  "$cli" inventory . > "$out/inventory.json"
  "$cli" audit --project . --policy examples/minimal-policy.json --out "$out/sample"
  "$cli" assess "$out/sample" --policy examples/minimal-policy.json
)

npm install --prefix "$tools" --ignore-scripts --prefer-offline --no-audit --no-fund \
  @openai/codex@0.175.0 playwright@1.56.0 postcss@8.5.6 axe-core@4.11.4
export NODE_PATH="$tools/node_modules"
smoke=(cargo run "${release[@]}" --example smoke_plugin -- --codex "$NODE_PATH/.bin/codex")
"${smoke[@]}"
if [[ -n ${WDES_TEST_REPO:-} ]]; then
  "${smoke[@]}" --source "$WDES_TEST_REPO" --ref "${WDES_TEST_REF:?Set the exact published revision}"
fi

if [[ -z ${WDES_IMPECCABLE_BIN:-} ]]; then
  case "$(uname -sm)" in
    "Linux x86_64") detector=linux-x64 ;;
    "Darwin x86_64") detector=darwin-x64 ;;
    "Darwin arm64") detector=darwin-arm64 ;;
    *) echo 'Set WDES_IMPECCABLE_BIN for this platform' >&2; exit 1 ;;
  esac
  # The native adapter checks its pinned SHA-256 before executing the detector.
  export WDES_IMPECCABLE_BIN="$tools/impeccable"
  curl --fail --silent --show-error --location --retry 2 -o "$WDES_IMPECCABLE_BIN" \
    "https://github.com/pbakaus/impeccable/releases/download/engine-v0.1.35/impeccable-$detector"
  chmod +x "$WDES_IMPECCABLE_BIN"
fi
if [[ -z ${WDES_CHROMIUM:-} ]]; then
  "$NODE_PATH/.bin/playwright" install chromium --only-shell
fi
export WDES_AXE_JS="$NODE_PATH/axe-core/axe.min.js"
node scripts/check-browser.cjs "$out" "$base" "$cli" "$manifest"
