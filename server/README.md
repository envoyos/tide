# Tide server

[Main.ts](src/Main.ts) starts one process for the web app, API, capture ingestion and outbound worker. [Application.ts](src/Application.ts) declares its capabilities and jobs. The [HTTP boundary](src/platform/http/Installed.ts) checks installed sessions and paired extension requests before the [domain endpoints](../domain/src/Api.ts) run.

See [Tide access](ACCESS.md) for owner, device, tester and review permissions.

## Run and migrate

Follow the [installation instructions](../README.md) for runtime credentials and an isolated Tide database. Build from the repository root with `pnpm build`. Run `pnpm migrate` with the migration credential, then `pnpm start` with the runtime credential. Startup verifies the migration history before serving requests.

Change tables in the owning feature and expose them through [the schema](src/platform/db/schema.ts). Run `pnpm db:generate` and review the new SQL and snapshot. [Migrations.ts](src/Migrations.ts) includes the SDK outbox, receipts and restore inventory in the first migration. This beta replaces the previous baseline. Use a fresh Tide database. Check the result with `pnpm test:database` against disposable PostgreSQL in Docker.

Run `pnpm bench:queries` with Docker to check query plans. It seeds a year of one active account into disposable PostgreSQL, calls each hot read through its service, and prints every statement's plan, time and buffers, slowest first. The volumes and why are in [Generator.ts](bench/seed/Generator.ts).

## Readiness

The runtime pool needs at least two connections. Use four by default. Run one replica. Live updates use local pub/sub. Allow two additional migration connections. The HTTP process answers `/health/live` with 204. Readiness at `/health` also requires a matching migration journal on the runtime pool and a reachable Core issuer. The worker, AI and storage report separately. Unknown means no recent operation has reported a result in this process.

The pinned SDK and runtime patches bring signed MCP content, extension settings, execution, readiness, service, workspace and review APIs to beta.2. Remove both when upgrading to published packages with these APIs. Use that CLI to sign a release. The older CLI rejects the new manifest. The signing script sets the minimum Core version to 0.1.0-beta.3 and the schema range to 1–1. Verify the first compatible version before publishing.

## Settings

The [installation instructions](../README.md) list the main `TIDE_*` settings. Two settings control [invitations and draft reviews](ACCESS.md). Two more affect security.

- `TIDE_TRUSTED_PROXY_HOPS` is the number of proxies that append to `x-forwarded-for` in front of Tide. It defaults to 1, the EnvoyOS edge. Raise it for each extra proxy or CDN, or every client shares the nearest proxy's address and its pairing limit. Set 0 when Tide is exposed directly, or clients can choose their own address.
- `TIDE_AUDIT_IP_SALT` keys the address hashes in audit events. Console creates it once per installation. On manual installs, supply a stable random value. Without it Tide picks a random salt at each start and logs a warning, so earlier hashes no longer match.

The [local development command](../README.md#develop-with-local-envoyos) sets `ENVOYOS_DEV_SEED=true` when you pass `--seed`. Tide honors it only at `https://tide.os.localhost` with an optional port. It adds sample drafts in the transaction that creates the owner. It never schedules a reminder or sends a post.

## Model access

Grant `intelligence.use` and assign profiles to Tide in Console. Both profiles must permit confidential inputs and structured output. Drafting also requires text, vision, tools and streaming. Classification handles smaller jobs. Either role can be unavailable independently.

[Models.ts](src/platform/models/Models.ts) resolves assignments for the active request or worker lease. [Gateway.ts](src/platform/models/Gateway.ts) pins each turn to a profile revision. [Spend.ts](src/modules/ai/Spend.ts) applies job preferences to the host's usage windows. Configure credentials, rates and hard limits in Console. Run `pnpm test server/test/unit/platform/models` for the adapter tests.

## Diagnose missing work

- For missing posts, check the [paired device](../extension/README.md), its upload queue and the [capture rules](../x/src/Operations.ts).
- Inspect each of the 21 [UTC schedules](src/roles/Control.ts) separately in Console. Late runs use the original scheduled time. Each task expires within ten minutes.
- A job that dies logs `Tide job failed` and is reported to the host as failed. The process keeps serving. Jobs with side effects declare one attempt, so the host does not run them again.
- For missing media, check storage grants, quota and the upload in Core. Keep the app database and the corresponding object versions together during recovery.

## Background work

Tide writes job references into `job_outbox` alongside the domain change. Core owns scheduling, leases and retries. Look up the run ID in Console. Raw captures, post text and model prompts stay out of job inputs. Rebuilds page captures by arrival and commit a cursor and the next job every 25 batches. A dry run writes a sample report. A restore (`capture.restore`) runs in one job. Each user runs one rebuild or restore at a time.

A scheduled post gets a timer keyed by reminder ID and wait number. Moving the post replaces the reminder. Each wake checks the current schedule, account and quiet hours. After six waits Tide cancels the reminder. A notification uses the same delivery key on replay. Review failed model calls before retrying them.

Restore with the EnvoyOS app recovery command so Core fences the old generation and reads [the restore inventory](src/RestoreInventory.ts). Check pending reminders and unfinished rebuilds before resuming. Never run the old scheduler against the same account.
