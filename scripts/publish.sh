#!/usr/bin/env bash
# Only the protected release job runs this script. Images come from the two cold restore tests.
set -euo pipefail
[[ "$PUBLISH" == true && ( "$GITHUB_EVENT_NAME" == workflow_dispatch || "$GITHUB_EVENT_NAME" == push ) && "$GITHUB_REPOSITORY" == envoyos/tide ]] || exit 1
[[ "$GITHUB_REF" == refs/heads/main && "$REVISION" == "$GITHUB_SHA" ]] || exit 1
[[ "$VERSION" == "$(jq -er '.version' dist/manifest.json)" && "$VERSION" == "$(jq -er .version package.json)" ]] || exit 1
if [[ -f tide-release.json ]]; then
  jq -er --arg version "$VERSION" 'select(.version == $version) | .notes | strings | select(length > 0)' \
    tide-release.json > "$RUNNER_TEMP/notes.md"
elif [[ "$GITHUB_EVENT_NAME" == push ]]; then
  exit 1
fi
head=$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)
if [[ "$head" != "$REVISION" ]]; then
  # An unrelated push during the build is safe only while main still contains this release.
  if [[ ! -f tide-release.json ]] ||
    [[ "$(gh api "repos/$GITHUB_REPOSITORY/compare/$REVISION...$head" --jq .status)" != ahead ]] ||
    [[ "$(gh api "repos/$GITHUB_REPOSITORY/contents/tide-release.json?ref=$head" --jq .sha)" != "$(git hash-object tide-release.json)" ]]; then
    echo "The release was superseded or main was rewritten. Check the current release declaration." >&2
    exit 1
  fi
fi
gh api "repos/$GITHUB_REPOSITORY/git/matching-refs/tags/v$VERSION" |
  jq -e --arg tag "refs/tags/v$VERSION" 'all(.[]; .ref != $tag)' >/dev/null

umask 077
key=$(mktemp "${RUNNER_TEMP:?}/publisher.XXXXXX")
trap 'rm -f "$key"' EXIT
printf '%s\n' "${TIDE_SIGNING_KEY:?Set the Tide Ed25519 key in the release environment}" > "$key"
unset TIDE_SIGNING_KEY
openssl pkey -in "$key" -pubout -out publisher.pem
openssl pkey -pubin -in publisher.pem -text -noout | grep -qi ed25519

image="ghcr.io/$GITHUB_REPOSITORY"
echo "$GH_TOKEN" | docker login ghcr.io -u "$GITHUB_ACTOR" --password-stdin
sources=()
for arch in amd64 arm64; do
  docker load -i "artifacts/$arch/image.tar.gz"
  docker inspect "tide:$arch" | jq -e --arg arch "$arch" --arg revision "$REVISION" '
    .[0] | .Architecture == $arch and .Os == "linux" and .Config.Labels["org.opencontainers.image.revision"] == $revision'
  ref="$image:$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT-$arch"
  docker tag "tide:$arch" "$ref"
  docker push "$ref"
  digest=$(docker buildx imagetools inspect "$ref" --format '{{.Manifest.Digest}}')
  [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1
  sources+=("$image@$digest")
done

docker buildx imagetools create --tag "$image:$VERSION" --metadata-file "$RUNNER_TEMP/index.json" "${sources[@]}"
digest=$(jq -er '."containerimage.descriptor".digest' "$RUNNER_TEMP/index.json")
docker buildx imagetools inspect "$image@$digest" --raw |
  jq -e '[.manifests[].platform | select(.os == "linux") | .architecture] | sort == ["amd64", "arm64"]'

# The clean baseline uses migration 1. Require the Core release whose SDK and CLI CI built and tested against.
platform=$(jq -er '.dependencies["@envoyos/sdk"]' package.json)
[[ "$(envoyos --version)" == "envoyos v$platform" ]] || exit 1
envoyos app sign --key "$key" --image "$image@$digest" --minimum 1 --maximum 1 --platform "$platform" --output release.json
envoyos app inspect release.json | jq -e --arg image "$image@$digest" --arg version "$VERSION" --arg platform "$platform" '
  .release | .image == $image and .version == $version and .manifest.id == "tide"
  and .schema == {"min":1,"max":1} and .platform.minimum == $platform'
sha256sum release.json extension.zip > checksums.txt
openssl pkeyutl -sign -rawin -inkey "$key" -in checksums.txt -out checksums.sig
openssl pkeyutl -verify -rawin -pubin -inkey publisher.pem -in checksums.txt -sigfile checksums.sig

flags=(--latest)
if [[ "$VERSION" == *-* ]]; then flags=(--prerelease --latest=false); fi
if [[ -f tide-release.json ]]; then
  flags+=(--notes-file "$RUNNER_TEMP/notes.md")
else
  flags+=(--generate-notes)
fi
gh release create "v$VERSION" --target "$REVISION" --title "Tide $VERSION" "${flags[@]}" \
  release.json extension.zip publisher.pem checksums.txt checksums.sig
