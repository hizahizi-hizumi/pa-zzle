#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF_USAGE'
Usage:
  ./scripts/chatgpt-verify.sh <offline-dependencies.tar.zst> [repository-root]
EOF_USAGE
}

fail() {
  printf 'chatgpt-verify: %s\n' "$*" >&2
  exit 1
}

[[ $# -ge 1 && $# -le 2 ]] || {
  usage >&2
  exit 2
}

archive="$(realpath "$1")"
repo_root="$(realpath "${2:-.}")"
[[ -f "$archive" ]] || fail "Artifact archive not found: $archive"
[[ -f "$repo_root/package.json" && -f "$repo_root/.node-version" && -f "$repo_root/bun.lock" ]] || fail "Repository Snapshot is incomplete: $repo_root"

# shellcheck disable=SC1091
source "$repo_root/.github/actions/offline-dependencies/inputs.env"
expected_schema="$OFFLINE_DEPENDENCIES_SCHEMA"
expected_node_version="$(tr -d '[:space:]' < "$repo_root/.node-version")"
expected_node_major="${expected_node_version%%.*}"

actual_node_major="$(node -p 'process.versions.node.split(".")[0]')"
actual_platform="$(uname -s | tr '[:upper:]' '[:lower:]')"
actual_arch="$(uname -m)"
actual_libc="$(getconf GNU_LIBC_VERSION 2>/dev/null | awk '{print $1}')"

[[ "$actual_node_major" == "$expected_node_major" ]] || fail "Node $expected_node_major is required, got $actual_node_major"
[[ "$actual_platform" == "$PLATFORM" ]] || fail "platform $PLATFORM is required, got $actual_platform"
[[ "$actual_arch" == "$ARCH" ]] || fail "architecture $ARCH is required, got $actual_arch"
[[ "$actual_libc" == "$LIBC" ]] || fail "libc $LIBC is required, got ${actual_libc:-unknown}"

packages=(frontend backend shared problem-pools)
generated_paths=("$repo_root/node_modules" "$repo_root/frontend/dist")
# Vite と Vitest は、パッケージの中の node_modules に作業ファイルを書く。
for package in "${packages[@]}"; do
  generated_paths+=("$repo_root/$package/node_modules")
done

run_dir="$(mktemp -d)"
dependency_stage_dir=""
owns_generated_paths=0
server_pid=""
cleanup() {
  if [[ -n "$server_pid" ]] && kill -0 "$server_pid" 2>/dev/null; then
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  if (( owns_generated_paths == 1 )); then
    rm -rf "${generated_paths[@]}"
  fi
  if [[ -n "$dependency_stage_dir" && -d "$dependency_stage_dir" ]]; then
    rm -rf "$dependency_stage_dir"
  fi
  rm -rf "$run_dir"
}
trap cleanup EXIT

expected_key="$(python3 -S "$repo_root/.github/actions/offline-dependencies/scripts/artifact_state.py" key --repo-root "$repo_root")"
archive_digest="$(sha256sum "$archive" | awk '{print $1}')"
dependency_cache_root="${TMPDIR:-/tmp}/pa-zzle-offline-dependencies"
dependency_dir="$dependency_cache_root/$archive_digest"
mkdir -p "$dependency_cache_root"

if [[ ! -e "$dependency_dir" ]]; then
  dependency_stage_dir="$(mktemp -d "$dependency_cache_root/.${archive_digest}.XXXXXX")"
  tar --zstd -xf "$archive" -C "$dependency_stage_dir"
  [[ -f "$dependency_stage_dir/manifest.env" ]] || fail "manifest.env not found in Artifact"
  [[ -d "$dependency_stage_dir/node_modules" ]] || fail "node_modules not found in Artifact"

  # shellcheck disable=SC1091
  source "$dependency_stage_dir/manifest.env"
  [[ "$OFFLINE_DEPENDENCIES_SCHEMA" == "$expected_schema" ]] || fail "Artifact schema does not match Repository Snapshot"
  [[ "$INPUT_KEY" == "$expected_key" ]] || fail "Artifact key does not match Repository Snapshot"

  if mv -T "$dependency_stage_dir" "$dependency_dir" 2>/dev/null; then
    dependency_stage_dir=""
  else
    rm -rf "$dependency_stage_dir"
    dependency_stage_dir=""
  fi
fi

[[ -f "$dependency_dir/manifest.env" ]] || fail "Cached manifest.env not found: $dependency_dir"
[[ -d "$dependency_dir/node_modules" ]] || fail "Cached node_modules not found: $dependency_dir"

# shellcheck disable=SC1091
source "$dependency_dir/manifest.env"
[[ "$OFFLINE_DEPENDENCIES_SCHEMA" == "$expected_schema" ]] || fail "Cached Artifact schema does not match Repository Snapshot"
[[ "$INPUT_KEY" == "$expected_key" ]] || fail "Cached Artifact key does not match Repository Snapshot"

for path in "${generated_paths[@]}"; do
  if [[ "$path" == */node_modules && ( -e "$path" || -L "$path" ) ]]; then
    fail "node_modules already exists: $path"
  fi
done

# パッケージ同士のリンクは node_modules からの相対パスなので、node_modules 全体を1つのリンクにすると展開先を指して切れる。
# パッケージへのリンクは写し、外部の依存だけを展開先へのリンクにする。
mkdir "$repo_root/node_modules"
# mkdir に成功した側だけが後始末をするので、同時に動いたもう一方の node_modules を消さない。
owns_generated_paths=1
find "$dependency_dir/node_modules" -mindepth 1 -maxdepth 1 \( -type l -o -name '@pa-zzle' \) \
  -exec cp -a -t "$repo_root/node_modules" {} +
find "$dependency_dir/node_modules" -mindepth 1 -maxdepth 1 ! -type l ! -name '@pa-zzle' \
  -exec ln -s -t "$repo_root/node_modules" {} +

export npm_config_registry=http://127.0.0.1:9
export NPM_CONFIG_REGISTRY=http://127.0.0.1:9

check_names=()
check_pids=()
failed_checks=()
start_check() {
  local package="$1"
  local script="$2"
  (
    cd "$repo_root/$package"
    TERM=dumb node --run "$script"
  ) &
  check_names+=("$package $script")
  check_pids+=("$!")
}

wait_checks() {
  local index
  for index in "${!check_pids[@]}"; do
    if ! wait "${check_pids[$index]}"; then
      failed_checks+=("${check_names[$index]}")
    fi
  done
  check_names=()
  check_pids=()
}

for package in "${packages[@]}"; do
  start_check "$package" check
  start_check "$package" typecheck
  start_check "$package" test
done
wait_checks

# backend のテストは配信する frontend/dist のファイルを数え上げるので、ビルドが dist を書き換える間に走らせると落ちる。
start_check frontend build
wait_checks

(( ${#failed_checks[@]} == 0 )) || fail "Quality checks failed: $(IFS=,; printf '%s' "${failed_checks[*]}")"

server_log="$run_dir/dev-server.log"
(
  cd "$repo_root/frontend"
  ../node_modules/.bin/vite --config vite.config.ts --host 127.0.0.1 --port 3000
) >"$server_log" 2>&1 &
server_pid=$!
server_ready=0
for _ in $(seq 1 40); do
  if curl --fail --silent --show-error http://127.0.0.1:3000/ >/dev/null 2>&1; then
    server_ready=1
    break
  fi
  if ! kill -0 "$server_pid" 2>/dev/null; then
    cat "$server_log" >&2
    fail "Frontend development server exited before becoming ready"
  fi
  sleep 0.25
done

if (( server_ready == 0 )); then
  cat "$server_log" >&2
  fail "Frontend development server did not become ready"
fi

css_response="$run_dir/index.css"
curl --fail --silent --show-error http://127.0.0.1:3000/src/index.css >"$css_response"
if grep -Fq '@apply' "$css_response"; then
  cat "$server_log" >&2
  fail "Tailwind directives were not transformed by the Vite development server"
fi

kill "$server_pid"
wait "$server_pid" 2>/dev/null || true
server_pid=""

printf 'chatgpt-verify: PASS input_key=%s\n' "$INPUT_KEY"
