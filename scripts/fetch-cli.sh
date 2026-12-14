#!/usr/bin/env bash
# On a Linux CI runner, verify both the pinned release and the exact binary before executing it.
set -euo pipefail
version=${1:?Expected the exact SDK version}
case "$(uname -m)" in
  x86_64) archive=envoyos-linux-amd64.tar.gz ;;
  aarch64) archive=envoyos-linux-arm64.tar.gz ;;
  *) exit 1 ;;
esac
work=$(mktemp -d "${RUNNER_TEMP:?}/cli.XXXXXX")
cd "$work"
printf '%s\n' "${ENVOYOS_PUBLIC_KEY:?Set the platform publisher public PEM}" > publisher.pem
for asset in checksums.txt checksums.sig "$archive"; do
  curl -fsSL --proto '=https' --retry 2 "https://github.com/envoyos/envoyos/releases/download/v$version/$asset" -o "$asset"
done
openssl pkeyutl -verify -pubin -inkey publisher.pem -rawin -in checksums.txt -sigfile checksums.sig
test "$(head -1 checksums.txt)" = "# envoyos $version"
digest=$(awk -v file="$archive" '$2 == file {print $1}' checksums.txt)
test "$(sha256sum "$archive" | cut -d' ' -f1)" = "$digest"
tar -xzf "$archive" envoyos
chmod 755 envoyos
test "$(./envoyos --version)" = "envoyos v$version"
echo "$work" >> "${GITHUB_PATH:?}"
