# Tide server

[Main.ts](src/Main.ts) starts one process for the web app, API, capture ingestion and outbound worker. [Application.ts](src/Application.ts) declares its capabilities and jobs. The [HTTP boundary](src/platform/http/Installed.ts) checks installed sessions and paired extension requests before the [domain endpoints](../domain/src/Api.ts) run.

## Run and migrate

Follow the [installation instructions](../README.md) for runtime credentials and an isolated Tide database. Build from the repository root with `pnpm build`. Run `pnpm migrate` with the migration credential, then `pnpm start` with the runtime credential. Startup verifies the migration history before serving requests.

Change tables in the owning feature and expose them through [the schema](src/platform/db/schema.ts). Run `pnpm db:generate` and review the new SQL and snapshot. Keep applied migrations immutable. [Migrate.ts](src/Migrate.ts) also prepares the worker journals. Check the result with `pnpm test:database` against disposable PostgreSQL in Docker.

## Model access

Grant `intelligence.use` and assign profiles to Tide in Console. Both profiles must permit confidential inputs and structured output. Drafting also requires text, vision, tools and streaming. Classification handles smaller jobs. Either role can be unavailable independently.

[Models.ts](src/platform/models/Models.ts) resolves assignments for the active request or worker lease. [Gateway.ts](src/platform/models/Gateway.ts) pins each turn to a profile revision. [Spend.ts](src/modules/ai/Spend.ts) applies job preferences to the host's usage windows. Configure credentials, rates and hard limits in Console. Run `pnpm test server/test/unit/platform/models` for the adapter tests.

## Diagnose missing work

- For missing posts, check the [paired device](../extension/README.md), its upload queue and the [capture rules](../x/src/Operations.ts).
- For scheduled work, inspect the maintenance job in Console and check `TIDE_SCHEDULES_ENABLED`. Review [Control.ts](src/roles/Control.ts) for the tasks due on each tick.
- For missing media, check storage grants, quota and transfer status. Keep the app database and the corresponding object versions together during recovery.
