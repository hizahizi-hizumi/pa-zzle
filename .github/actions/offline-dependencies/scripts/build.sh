#!/usr/bin/env bash
set -euo pipefail

repo_root="${1:?repository root is required}"
expected_sha="${2:?expected commit SHA is required}"
input_key="${3:?input key is required}"
scripts_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cd "$repo_root"
actual_sha="$(git rev-parse HEAD)"
if [[ "$actual_sha" != "$expected_sha" ]]; then
  printf 'offline-dependencies: checked out %s, expected %s\n' "$actual_sha" "$expected_sha" >&2
  exit 1
fi

# shellcheck disable=SC1091
source .github/actions/offline-dependencies/inputs.env

actual_platform="$(uname -s | tr '[:upper:]' '[:lower:]')"
actual_arch="$(uname -m)"
actual_libc="$(getconf GNU_LIBC_VERSION 2>/dev/null | awk '{print $1}')"
expected_bun_version="$(python3 -S "$scripts_dir/artifact_state.py" bun-version --repo-root "$repo_root")"
actual_bun_version="$(bun --version)"

[[ "$actual_platform" == "$PLATFORM" ]] || {
  printf 'offline-dependencies: platform %s is required, got %s\n' "$PLATFORM" "$actual_platform" >&2
  exit 1
}
[[ "$actual_arch" == "$ARCH" ]] || {
  printf 'offline-dependencies: architecture %s is required, got %s\n' "$ARCH" "$actual_arch" >&2
  exit 1
}
[[ "$actual_libc" == "$LIBC" ]] || {
  printf 'offline-dependencies: libc %s is required, got %s\n' "$LIBC" "${actual_libc:-unknown}" >&2
  exit 1
}
[[ "$actual_bun_version" == "$expected_bun_version" ]] || {
  printf 'offline-dependencies: Bun %s is required, got %s\n' "$expected_bun_version" "$actual_bun_version" >&2
  exit 1
}

install_dir="$(python3 -S "$scripts_dir/artifact_state.py" install-dir --repo-root "$repo_root")"
modules="$install_dir/node_modules"
stage="$RUNNER_TEMP/offline-dependencies-stage"
rm -rf "$stage" "$modules"
mkdir -p "$stage/$install_dir"

(
  cd "$install_dir"
  bun install --frozen-lockfile
)

rm -rf "$modules/bun" "$modules/@oven"
rm -f "$modules/.bin/bun" "$modules/.bin/bunx"
find "$modules" -mindepth 1 -maxdepth 2 -type d -name '*linux-x64-musl*' -prune -exec rm -rf {} +
find "$modules" -type l -lname '*linux-x64-musl*' -delete

mv "$modules" "$stage/$modules"

# 同じ依存の別の版を2つのパッケージが使うと、bun は片方をパッケージの中の node_modules に入れる。
if unarchived="$(compgen -G '*/node_modules')"; then
  printf 'offline-dependencies: dependencies outside %s are not archived: %s\n' "$modules" "${unarchived//$'\n'/ }" >&2
  exit 1
fi

cat > "$stage/manifest.env" <<EOF_MANIFEST
OFFLINE_DEPENDENCIES_SCHEMA=$OFFLINE_DEPENDENCIES_SCHEMA
INPUT_KEY=$input_key
EOF_MANIFEST

archive="offline-dependencies-${input_key}.tar.zst"
tar --zstd -cf "$archive" -C "$stage" .
printf 'offline-dependencies: archive=%s bytes=%s\n' "$archive" "$(stat -c '%s' "$archive")"
printf 'archive=%s\n' "$archive" >> "$GITHUB_OUTPUT"
