#!/usr/bin/env bash
# Switch all consumers together after the selected release reaches npm.
set -euo pipefail
cd "$(dirname "$0")/.."
version=${1:?Pass the published EnvoyOS version without a leading v}
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-(beta|rc)\.[0-9]+)?$ || "$version" == 0.0.0 ]]; then
  echo 'Choose an exact platform version. The npm bootstrap is not a usable SDK.' >&2
  exit 1
fi

for library in sdk runtime react; do
  test "$(npm view "@envoyos/$library@$version" version)" = "$version"
done

manifests=(package.json server/package.json web/package.json)
files=("${manifests[@]}" pnpm-workspace.yaml pnpm-lock.yaml)
mkdir -p research/scratchpad
backup=$(mktemp -d research/scratchpad/adopt.XXXXXX)
tar -cf "$backup/original.tar" "${files[@]}"
trap 'if [[ $? != 0 ]]; then tar -xf "$backup/original.tar"; fi; rm -rf "$backup"' EXIT

for file in "${manifests[@]}"; do
  jq --arg version "$version" '
    .dependencies |= with_entries(if (.key | test("^@envoyos/(sdk|runtime|react)$")) then .value = $version else . end)
  ' "$file" > "$backup/manifest"
  mv "$backup/manifest" "$file"
done
if grep -q 'file:vendor/envoyos-' pnpm-workspace.yaml; then
  awk '
    /^overrides:$/ { block = 1; next }
    block && /file:vendor\/envoyos-/ { next }
    block && /^$/ { block = 0; next }
    block { print "overrides:"; block = 0 }
    { print }
  ' pnpm-workspace.yaml > "$backup/workspace"
  mv "$backup/workspace" pnpm-workspace.yaml
fi
pnpm install --lockfile-only --no-frozen-lockfile
pnpm install --frozen-lockfile
