# Tide

Tide is a private workspace for the X accounts you track. Pair the [extension](extension/README.md) to capture activity while you browse. Review posts and people, save drafts, plan reminders and match published posts against captures. Posting stays in X. Tide never sends a post on your behalf.

## Build from source

Use Node 26.15.0, pnpm 12.29.0 and Docker. Until the EnvoyOS packages are published, prepare a separate EnvoyOS checkout at the commit in [the build workflow](.github/workflows/verify.yml). Run `pnpm install --frozen-lockfile` and `pnpm build` in that checkout. From Tide, set `HOST_SOURCE` to its absolute path.

```sh
bash scripts/pack-sdk.sh "$HOST_SOURCE"
pnpm install --frozen-lockfile
node "$HOST_SOURCE/scripts/dist/envoyos.mjs" app release --dry-run
pnpm test:database
docker build -t tide:local .
bash scripts/test-image.sh tide:local
```

The lockfile verifies the three archive digests. The image uses Tide sources and these archives only. The dry run checks the code, runs unit tests and builds the server, web app and extension. The image test migrates twice, restores a separate database and checks access with outbound networking blocked. For sample data run `pnpm preview` and open the [web preview](web/README.md).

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

Set the repository variable `ENVOYOS_REPOSITORY` if the pinned host commit lives in a different public repository. Dispatch the workflow on the reviewed commit with its full SHA and the exact app version. Download the resulting archive. Load the image with `docker load -i image.tar.gz`, tag it and push it to your registry. Use the registry digest for signing. Keep the Ed25519 private key outside both checkouts.

```sh
envoyos app keygen "$HOME/tide-publisher.pem"
envoyos app sign --key "$HOME/tide-publisher.pem" --image "$IMAGE_AT_SHA256" --output release.json
envoyos app inspect release.json
```

Generate the key once. Run signing alongside the matching `dist/manifest.json`. Distribute the signed file and extension archive. Use `envoyos app update` with the same review steps and publisher for later versions. Core upgrades leave Tide pinned.

See [contributor conventions](AGENTS.md), [server configuration](server/README.md) and the [Apache license](LICENSE).
