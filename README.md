# Tide

Tide is a private workspace for the X accounts you track. Pair the [extension](extension/README.md) to capture activity while you browse. Review posts and people, save drafts, plan reminders and match published posts against captures. Posting stays in X. Tide never sends a post on your behalf.

## Build from source

Use Node 26.15.0, pnpm 12.29.0 and Docker. Use the signed EnvoyOS CLI matching the exact SDK version in [package.json](package.json).

Until the first npm adoption, the lockfile uses local archives. For this checkout, clone [EnvoyOS](https://github.com/envoyos/envoyos) separately at the exact SHA in [the build workflow](.github/workflows/verify.yml). Run `pnpm install --frozen-lockfile` and `pnpm build` there. Set `HOST_SOURCE` to its absolute path and run `bash scripts/pack-sdk.sh "$HOST_SOURCE"` from Tide. Substitute `node "$HOST_SOURCE/scripts/dist/envoyos.mjs"` for `envoyos` below. After adoption, builds use the npm lockfile alone.

```sh
pnpm install --frozen-lockfile
envoyos app release --dry-run
pnpm test:database
docker build -t tide:local .
bash scripts/test-image.sh tide:local
```

The dry run checks the code, runs unit tests and builds the server, web app and extension. The image test migrates twice, restores a separate database and checks access with outbound networking blocked. For sample data run `pnpm preview` and open the [web preview](web/README.md).

## Install a signed release

Use the EnvoyOS CLI in your operator directory. Verify the publisher fingerprint through a trusted channel before applying. Use a dedicated HTTPS origin and point its reverse proxy at the proposed loopback port.

```sh
envoyos app inspect release.json
envoyos app install release.json --origin https://tide.example.org --plan
envoyos app install release.json --apply "$APPROVAL" --publisher "$FINGERPRINT"
```

The plan includes the required storage, job and background grants. Background access lets Tide act for the owner after the browser closes, including paired-device requests and scheduled work. Review the grant before installation. The installer provisions a dedicated database and runs migrations with a separate login.

Add only the optional grants you need to the plan with `--grant intelligence.use,notifications.send,telegram.commands,mcp.tools,telemetry.emit`. Configure AI in Console. Both roles need confidential inputs and structured output. Drafting also needs text, vision, tools and streaming. Set the app budget there. For Telegram, grant both commands and notifications and link the owner. Authorize individual MCP tools on a scoped client.

Before applying, put raw settings in `state/applications/<project>/<installation-id>/settings.env` with owner-only access. On a manual installation set them on the application container. Set `TIDE_EXTENSION_ORIGIN` to the exact `chrome-extension://` origin. Until then extension access is disabled. Keep `TIDE_AUDIT_IP_SALT` private and stable. The account limit defaults to ten. Override it with `TIDE_LIMIT_ACCOUNTS_PER_USER`. Set `TIDE_SCHEDULES_ENABLED=false` to pause product sweeps.

Open Tide and sign in through Home. In Settings, open Extension and follow the [pairing guide](extension/README.md). Browse X while signed in and choose Upload now. The first capture adds the account automatically. Revoked devices need a new pairing code. Back up the app database and the matching EnvoyOS file versions together. Stop the old process before restoring or changing delivery ownership.

## Release

1. Once the SDK, React bindings, runtime and matching CLI are published, Tide can adopt them immediately. The `@envoyos/*` scope is exempt from the 24-hour package age rule. Run `bash scripts/use-platform.sh "$PLATFORM_VERSION"` with an exact version such as `0.1.0-beta.0`. The command requires jq. It replaces all three dependency pins and removes the initial archive overrides. Review and commit the manifests, workspace file and lockfile. Never use the npm bootstrap version.
2. In `envoyos/tide`, set the Actions variable `ENVOYOS_PUBLIC_KEY` to the independently verified EnvoyOS public PEM. Restrict the `release` environment to main and leave required reviewers empty. Generate a separate Tide key once with `envoyos app keygen "$HOME/tide-publisher.pem"`. Back it up offline and store its private PEM as the environment secret `TIDE_SIGNING_KEY`. Give Actions write access to repository releases and GHCR.
3. Set the same Tide version in [package.json](package.json) and [TideRelease](domain/src/Contract.ts). Dispatch **Tide** on main with the full reviewed commit SHA and that version. Leave **Publish** off for rehearsal. Download the two artifacts and review the declarations. Pull requests and main pushes only run verification.
4. To publish, dispatch the reviewed commit again with **Publish** on. No further approval is required. The job compares the native manifests, pushes the tested AMD64 and ARM64 images to `ghcr.io/envoyos/tide` and signs the image index digest. It attaches `release.json`, the extension ZIP and signed checksums to the GitHub release. Make the GHCR package public for anonymous installs. Distribute the Tide publisher fingerprint independently.

Verify the extension and release with OpenSSL 3 or later. Check the SHA-256 of the DER public key against the trusted Tide fingerprint before using the downloaded key.

```sh
openssl pkey -pubin -in publisher.pem -outform DER | openssl dgst -sha256
openssl pkeyutl -verify -pubin -inkey publisher.pem -rawin -in checksums.txt -sigfile checksums.sig
sha256sum -c checksums.txt
envoyos app inspect release.json
```

Use `envoyos app update` with the same review steps and publisher for later versions. Core upgrades leave Tide pinned.

See [contributor conventions](AGENTS.md), [server configuration](server/README.md) and the [Apache license](LICENSE).
