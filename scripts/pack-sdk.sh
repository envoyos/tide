#!/usr/bin/env bash
# Bootstrap before these SDK versions are published. Only the archives enter Tide's build.
set -euo pipefail
cd "$(dirname "$0")/.."
output="$PWD/vendor"
mkdir -p "$output"
cd "${1:?Pass the absolute path of a prepared EnvoyOS checkout}"
pnpm exec tsc -b packages/runtime packages/react
for package in sdk runtime react; do
  pnpm --filter "@envoyos/$package" pack --pack-destination "$output" >/dev/null
done
