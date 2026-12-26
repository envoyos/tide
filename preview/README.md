# Tide preview

A made-up workspace behind a mock of Tide's API, so the web app runs without a server. Run `pnpm preview` at the repository root and open the [sample workspace](http://localhost:4005/?preview=heavy). The web app loads this package only in development; production builds leave it out.

[install.ts](src/install.ts) puts the mock server behind the page's `fetch` and mounts the god mode panel (⌘.). [world](src/world) holds the sample data and what each action does to it. [server](src/server) answers every endpoint of [`TideApi`](../domain/src/Api.ts) from the world, so a new endpoint needs a handler here before the types check. [store.ts](src/store.ts) keeps the actions in session storage and plays them again after a reload.

Tests of the web app can answer their requests from a preview world: see [PreviewApi.ts](test/utils/PreviewApi.ts), imported as `@envoyos/tide-preview/testing/PreviewApi`.

Run `pnpm test preview/test` at the repository root. The panel's and the scenarios' browser tests run with the web app's, in [web/test/browser/preview](../web/test/browser/preview).
