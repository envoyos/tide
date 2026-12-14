# Working on Tide

Tide is an independent EnvoyOS application. Read [the setup guide](README.md) and the README beside the code you change. Check the working tree first. Preserve the Tide name, artwork and license notices.

## Ownership

- Keep the release declaration in [Application.ts](server/src/Application.ts). Keep the public SDK and runtime as versioned dependencies. Never resolve packages through a sibling checkout or import host internals.
- Put wire schemas, identifiers, typed errors and pure decisions in [domain](domain/README.md). Keep the API and its callers on the same contract. A breaking wire change requires a new contract version and an actionable client upgrade path.
- The [X parser](x/README.md) owns capture rules. Keep the server and [extension](extension/README.md) on those rules. Never store cookies, credentials, private messages or raw personal captures in fixtures.
- The [server](server/README.md) owns Tide's database and migrations. Check ownership on each operation. Use the current installed session or worker lease for platform access. Request each grant explicitly. An app preference cannot override a denied grant or a budget.
- Keep screen state and queries in [web](web/README.md), reusable controls in [ui](ui/README.md) and examples in [uikit](uikit/README.md). Preserve keyboard behavior, focus, both themes, reduced motion and phone layouts.

## Implementation

Use Effect v4 for application workflows and tests. Define dependencies as services and compose scoped layers at entry points. Read settings with Config and keep secrets Redacted. Adapt Promise APIs at the external boundary. Use typed failures for expected outcomes. Never retry a side effect after an uncertain result unless the receiver guarantees deduplication.

Use descriptive imports and full module names. Inline short, single-use expressions and create errors at the failure site. Extract domain rules and repeated invariants near their owners. Use [column definitions](server/src/platform/db/columns.ts) for repeated storage conventions. Avoid general utility packages.

Separate external and local imports, independent declarations and logical steps with blank lines. Add TSDoc to public APIs with a short purpose, stability, category and version. Document constraints that affect the caller. Keep generated route trees and migration snapshots generated.

## Verification

Use the pinned Node and pnpm versions in [package.json](package.json). Run focused tests first. Before handoff, run `pnpm check` and `pnpm build`. Run `pnpm test:database` with Docker for persistence or worker changes. Test UI work in the affected browser project and preview. Check errors, empty states and denied access. Use fixtures for external sends. Never publish real posts during verification.

Keep local plans, progress and temporary evidence under the excluded `research/` directory. Do not commit credentials, database dumps or private test data. Report checks that could not run.
