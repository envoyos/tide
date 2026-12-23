# Tide

Tide is a private workspace for the X accounts you track. Pair the [extension](extension/README.md) to capture activity while you browse. Review posts and people, save drafts, plan reminders and match published posts against captures. Posting stays in X. Tide never sends a post on your behalf.

## Develop with local EnvoyOS

Keep the EnvoyOS and Tide checkouts side by side. From the EnvoyOS root, run the following commands with Docker running.

```sh
pnpm install --frozen-lockfile
pnpm dev --app ../tide --full --seed
```

Enroll the owner on the printed Home URL, then open Tide from Home. The local HTTPS site uses real sessions and saves changes in Tide's database. Edit `web/src` or `ui/src` for live UI changes. For an isolated browser preview, run `pnpm preview` in Tide instead.

On the owner's first visit, `--seed` adds the fictional account `tide_sample` and three drafts to the Calendar tray. Omit it to start empty. Later starts keep your changes, even if you remove the sample account. To test the [extension](extension/README.md#load-and-pair), use a separate Chromium profile and pair with the printed Tide HTTPS address, including the port.

## Build from source

Use Node 26.15.0, pnpm 12.29.0 and Docker. Use the signed EnvoyOS CLI matching the exact SDK version in [package.json](package.json).

```sh
pnpm install --frozen-lockfile
envoyos app release --dry-run
pnpm test:database
docker build -t tide:local .
bash scripts/test-image.sh tide:local
```

The dry run checks the code, runs unit tests and builds the server, web app and extension. The image test migrates twice, restores a separate database and checks access with outbound networking blocked. For sample data run `pnpm preview` and open the [web preview](web/README.md).

## Upgrade the extension

Tide now requires HTTP contract 3. Update the server, reload the web app and update the extension together. After the upgrade, start any paged People list from its first page.

Verify the release checksums before extracting `extension.zip`. In Chromium, open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select the directory containing the manifest. Check that the ID is `jcbcablfcefaegbmofdcnejcilajdpif`. For later updates replace the files in that directory and press **Reload**.

When upgrading from beta.1 or earlier, disable the old extension first. Review any local data you need before removing it. Earlier builds could capture activity on private pages. Do not import an old queue. Revoke the old device in Tide. On manual installs, update the server origin below and restart Tide. Pair again. Reload any open X tabs. Review existing archives, exports and backups separately. Updating does not erase previously captured data.

Parser 3 can read more of your saved history. Upgrading alone does not reprocess older captures: choose Rebuild from captures in Settings → Extension, check the dry run, then confirm. Restore after reset there brings stored captures back after a database reset. A rebuild can only recover fields present in retained captures. It skips private-page records and leaves the original archive in place.

## Install a signed release

In EnvoyOS Console, open **Applications** and review the signed Tide release. The published beta.2 descriptor lacks the required database profile and extension ID. Choose a newer signed release that includes both. Check the permissions and approve installation. Console generates the audit salt and sets the extension origin. Open Tide from Home, then [pair your browser](extension/README.md#load-and-pair).

For a manual installation, use the EnvoyOS CLI in your operator directory. Verify the publisher fingerprint through a trusted channel before applying. Use a dedicated HTTPS origin and point its reverse proxy at the proposed loopback port.

```sh
envoyos app inspect release.json
envoyos app install release.json --origin https://tide.example.org --plan
envoyos app install release.json --apply "$APPROVAL" --publisher "$FINGERPRINT"
```

The plan includes storage, job, background and trial permissions. Invitations and draft reviews are off by default. See [tester and reviewer access](server/ACCESS.md) for the settings and limits. Background access lets Tide act for the owner after the browser closes, including paired-device requests and scheduled work. Review the grant before installation. The installer provisions a dedicated database and runs migrations with a separate login.

Add only the optional grants you need to the plan with `--grant intelligence.use,notifications.send,telegram.commands,mcp.tools,mcp.resources,mcp.skills,mcp.prompts,telemetry.emit,sharing.documents`. Configure AI in Console. Both roles need confidential inputs and structured output. Drafting also needs text, vision, tools and streaming. Set the app budget there. For Telegram, grant both commands and notifications and link the owner.

### MCP access

Connect an OAuth client to the workspace MCP URL and approve its Tide permissions in Console. For scheduled runs, use a client that refreshes OAuth tokens automatically.

- Skills include `tide-chat`, `tide-cycle` and `tide-weekly`. Approve the tools a skill needs separately.
- Resources cover safety, X ranking and suggestion formats. The `tide.guide` tool can also read these guides and all three skill files.
- Prompts include `draft-post` (account and topic), `review-mentions` and `weekly-review` (account). They ask for a response in chat using read tools.

Before applying a CLI installation, put raw settings in `state/applications/<project>/<installation-id>/settings.env` with owner-only access. On a manual installation set them on the application container. Set `TIDE_EXTENSION_ORIGIN` to `chrome-extension://jcbcablfcefaegbmofdcnejcilajdpif` for the new unpacked Chromium extension. Older builds use the ID shown in `chrome://extensions`. Until then extension access is disabled. Keep `TIDE_AUDIT_IP_SALT` private and stable. The account limit defaults to ten. Override it with `TIDE_LIMIT_ACCOUNTS_PER_USER`. Manage recurring work in EnvoyOS Console. This beta requires a fresh Tide database and a Core build supporting durable jobs, timers and app recovery.

Open Tide and sign in through Home. For a separate landing page, set `OS_HOME_SUBDOMAIN=home` on the EnvoyOS server and edge before enrolling your first passkey. Tide follows the configured Home address automatically.

In Settings, open Extension and follow the [pairing guide](extension/README.md). Browse X while signed in and choose Upload now. The first capture adds the account automatically. Revoked devices need a new pairing code. Back up the app database and the matching EnvoyOS file versions together. Stop the old process before restoring or changing delivery ownership.

## Release

1. Once the SDK, React bindings, runtime and matching CLI are published, Tide can adopt them immediately. The `@envoyos/*` scope is exempt from the 24-hour package age rule. Run `bash scripts/use-platform.sh "$PLATFORM_VERSION"` with an exact version such as `0.1.0-beta.1`. The command requires jq. It replaces all three dependency pins. Review and commit the manifests, workspace file and lockfile. Never use the npm bootstrap version.
2. In `envoyos/tide`, set the Actions variable `ENVOYOS_PUBLIC_KEY` to the independently verified EnvoyOS public PEM. Restrict the `release` environment to main and leave required reviewers empty. Generate a separate Tide key once with `envoyos app keygen "$HOME/tide-publisher.pem"`. Back it up offline and store its private PEM as the environment secret `TIDE_SIGNING_KEY`. Give Actions write access to repository releases and GHCR.
3. Set the repository variable `RELEASE_ENABLED=true` to enable version PRs and publication. Add a changeset with `pnpm exec changeset` for a user-facing change. The [version workflow](.github/workflows/version.yml) keeps the workspace on one Tide version. Merging its PR changes `tide-release.json` and starts [Release](.github/workflows/release.yml).
4. To rehearse, dispatch **Release** on main with **dry_run** enabled. To publish an unreleased version from main manually, clear **dry_run**. Both paths run [CI](.github/workflows/ci.yml), test cold recovery on AMD64 and ARM64 and compare the manifests. A live run publishes the tested images to `ghcr.io/envoyos/tide` and signs the image index digest without further approval.
5. Make the GHCR package public for anonymous installs. Distribute the Tide publisher fingerprint independently. Use [Release smoke](.github/workflows/release-smoke.yml) to verify a published version.

Verify the extension and release with OpenSSL 3 or later. Check the SHA-256 of the DER public key against the trusted Tide fingerprint before using the downloaded key.

```sh
openssl pkey -pubin -in publisher.pem -outform DER | openssl dgst -sha256
openssl pkeyutl -verify -pubin -inkey publisher.pem -rawin -in checksums.txt -sigfile checksums.sig
sha256sum -c checksums.txt
envoyos app inspect release.json
```

Use `envoyos app update` with the same review steps and publisher for later versions. Core upgrades leave Tide pinned.

See [contributor conventions](AGENTS.md), [server configuration](server/README.md) and the [Apache license](LICENSE).
