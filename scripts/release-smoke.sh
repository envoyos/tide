#!/usr/bin/env bash
set -euo pipefail
[[ "${VERSION:?}" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-(beta|rc)\.[0-9]+)?$ ]] || { echo "Invalid Tide version" >&2; exit 1; }
[[ "${PUBLISHER:?}" =~ ^[0-9a-f]{64}$ ]] || { echo "Invalid publisher fingerprint" >&2; exit 1; }

mkdir -p research/scratchpad
work=$(mktemp -d "$PWD/research/scratchpad/smoke.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
cd "$work"
gh release download "v$VERSION" --repo envoyos/tide -p publisher.pem -p checksums.txt -p checksums.sig -p release.json -p extension.zip
test "$(openssl pkey -pubin -in publisher.pem -outform DER | sha256sum | cut -d' ' -f1)" = "$PUBLISHER"
openssl pkeyutl -verify -pubin -inkey publisher.pem -rawin -in checksums.txt -sigfile checksums.sig
sha256sum release.json extension.zip | cmp - checksums.txt
unzip -tq extension.zip
unzip -p extension.zip manifest.json | jq -e --arg version "$VERSION" '
  .manifest_version == 3 and .version_name == $version and .version == ($version | split("-")[0])' >/dev/null

image=$(envoyos app inspect release.json | jq -er --arg version "$VERSION" --arg publisher "$PUBLISHER" '
  select(.publisher == $publisher and .release.version == $version and .release.manifest.id == "tide") | .release.image')
[[ "$image" =~ ^ghcr\.io/envoyos/tide@sha256:[0-9a-f]{64}$ ]]

# Use the public registry endpoint without the runner's credentials, just as a fresh install would.
token=$(curl -fsS 'https://ghcr.io/token?service=ghcr.io&scope=repository:envoyos/tide:pull' | jq -er .token)
curl -fsS -H "Authorization: Bearer $token" \
  -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' \
  "https://ghcr.io/v2/envoyos/tide/manifests/$VERSION" -o index.json
test "sha256:$(sha256sum index.json | cut -d' ' -f1)" = "${image##*@}"
jq -e '[.manifests[].platform | select(.os == "linux") | .architecture] | sort == ["amd64", "arm64"]' index.json >/dev/null
echo "Verified Tide $VERSION, its extension and $image"
