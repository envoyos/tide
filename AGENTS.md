# Working on Tide

Tide is an independent EnvoyOS application. Read [the setup guide](README.md) and the README beside the code you change. Check the working tree first. Preserve the Tide name, artwork and license notices.

## Product direction and priorities

Tide is an Effect v4 and TypeScript app for the EnvoyOS personal OS. Build it against Core through the public EnvoyOS SDK. Keep Tide's product rules, UI, data and migrations here. Use Core for identity, permissions, AI, storage, search, execution, notifications and telemetry as each shared contract lands. Take missing shared capabilities to the platform roadmap. Avoid building a second platform inside Tide.

Follow the 20-phase personal OS roadmap in order.

1. Complete and verify all 20 infrastructure phases, including the Tide work and reference fixtures each phase requires. Fix correctness issues as they arise.
2. Improve Console's UI and fix its remaining bugs. Do the same for Tide.
3. Then build new daily-use apps such as Notes and Drive.

If a request would take us off this course, say no to the detour. Explain what it would delay and recommend the next step on the roadmap. Treat a deliberate change to the product goal as a separate decision and update this guidance explicitly.

## Ownership

- Keep the release declaration in [Application.ts](server/src/Application.ts). Keep the public SDK and runtime as versioned dependencies. Never resolve packages through a sibling checkout or import host internals.
- Put wire schemas, identifiers, typed errors and pure decisions in [domain](domain/README.md). Keep the API and its callers on the same contract. A breaking wire change requires a new contract version and an actionable client upgrade path.
- The [X parser](x/README.md) owns capture rules. Keep the server and [extension](extension/README.md) on those rules. Never store cookies, credentials, private messages or raw personal captures in fixtures.
- The [server](server/README.md) owns Tide's database and migrations. Check ownership on each operation. Use the current installed session or worker lease for platform access. Request each grant explicitly. An app preference cannot override a denied grant or a budget.
- Keep screen state and queries in [web](web/README.md), reusable controls in [ui](ui/README.md), examples in [uikit](uikit/README.md) and sample data in [preview](preview/README.md). Preserve keyboard behavior, focus, both themes, reduced motion and phone layouts.

## Implementation

Use Effect v4 for application workflows and tests. Define dependencies as services and compose scoped layers at entry points. Read settings with Config and keep secrets Redacted. Adapt Promise APIs at the external boundary. Use typed failures for expected outcomes. Never retry a side effect after an uncertain result unless the receiver guarantees deduplication.

Use descriptive imports and full module names. Inline short, single-use expressions and create errors at the failure site. Extract domain rules and repeated invariants near their owners. Use [column definitions](server/src/platform/db/columns.ts) for repeated storage conventions. Avoid general utility packages.

Show times, dates and numbers through `@envoyos/tide-ui/format` (`useFormat` in components), never a local `Intl` or `toLocale*` call, and write separators as words, not middle dots. `pnpm check` runs [scripts/Conventions.ts](scripts/Conventions.ts), which fails when a file gains either, a select, date field or `<details>` the browser draws instead of the kit, or an icon from outside `@envoyos/tide-ui/icons`. After removing some, record the lower counts with `node scripts/Conventions.ts --write`.

Separate external and local imports, independent declarations and logical steps with blank lines. Add TSDoc to public APIs with a short purpose, stability, category and version. Document constraints that affect the caller. Keep generated route trees and migration snapshots generated.

## Clean up local runs

Track the processes, ports, Compose projects, build tags and scratch paths you create. On success, failure or interruption, stop temporary servers and containers and remove their unused networks, test images, build cache and disposable scratch copies. Keep a short verification record and any evidence needed to reproduce an open failure.

Check ownership before deleting anything. Scope cleanup to the run using exact names, labels or a dedicated builder. Never prune the whole Docker host or remove shared caches, user data, volumes, credentials or backups. Leave services running only when requested. Check listeners, Docker resources and disk use before handoff. Report anything left behind and why.

## Verification

Use the pinned Node and pnpm versions in [package.json](package.json). Run focused tests first. Before handoff, run `pnpm check` and `pnpm build`. Run `pnpm test:database` with Docker for persistence or worker changes. Test UI work in the affected browser project and preview. Check errors, empty states and denied access. Use fixtures for external sends. Never publish real posts during verification.

Keep local plans, progress and temporary evidence under the excluded `research/` directory. Do not commit credentials, database dumps or private test data. Report checks that could not run.
