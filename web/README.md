# Tide web app

Run `pnpm preview` at the repository root. Open the [sample workspace](http://localhost:4005/?preview=heavy) or [empty account](http://localhost:4005/?preview=newPerson). The preview saves changes in the current tab. Use `?preview=off` to leave it. Production builds exclude the [preview](../preview/README.md).

## Sign in

Follow the [Tide setup guide](../README.md) and launch Tide from Home. The installed server serves both the UI and its API. Direct visits start the sign-in flow through `/auth/login`. [Startup](src/open.ts) requests `/auth/bootstrap` while the browser loads the router. Production routes wait for a verified owner. Only a verified tester can load the separate [trial workspace](../server/ACCESS.md). A review opens on the Share site. The response includes the Tide profile, display preferences and selected accounts. When the account list or settings exceed the response budget, Tide loads them separately. The extension keeps using its device credentials. The [API client](src/lib/api/client.ts) sends the session's CSRF token and Tide contract version. Display preferences are stored with the owner in Tide's database.

In Console, assign Tide's model roles for AI actions and connect Telegram for alerts. You can use Tide without either integration.

## Verify a change

Run `node scripts/launch.ts` from the root to measure Home’s production JavaScript. CI fails above the budget in that script (340 kB gzip; the target is 300 kB) and on eager imports of optional features. Overlays, toasts, motion and shortcuts load once the browser is idle through `idle` in [Deferred.tsx](src/components/Deferred.tsx). The SDK patch supplies the phase 5 bootstrap contract until the next SDK release.

1. Run `pnpm test web/test` from the repository root, and `pnpm --filter @envoyos/tide-web test --project browser` for the Chromium tests. Run `pnpm --filter @envoyos/tide-web build` to produce `dist/web` at the repository root.
   Run `pnpm --filter @envoyos/tide-web test:accessibility` to scan every route in the sample workspace with axe-core, in both themes at desktop and phone widths. It fails on any serious or critical violation. Pass paths, such as `/people`, to scan only those.
2. Check the first action in the empty account. In the sample workspace, open a record from a list and reload the page. Verify Back returns to the list.
3. Repeat at phone width and with the keyboard. Use the [component catalog](../uikit/README.md) to isolate a control.

## When an integration is unavailable

- **Ask** needs the drafting role. Open Settings, then AI usage. Follow the Console links to connect a provider, add a model profile and assign it. Return to the original tab to refresh access without losing your question. The budget notice shows the application limit and its UTC reset. More specific limits can still block a request.
- **Telegram** needs a linked chat and notification access. Pair the chat in Console, return to Settings, then Telegram, and send a test. Grant Telegram command access to use replies.
- **Extension** access ends when its device is revoked. Open Settings, then Devices, and generate a new one-time pairing code. Use the same Tide address in the extension. Check Settings, then Extension, for the most recent capture.

## Production assets

The Vite build uses the pinned EnvoyOS runtime's `assetDelivery()` plugin. Deploy the complete `dist/web` directory with the server. A mismatched manifest stops startup. Tide draws its mark inline while the session loads. The server revalidates the document and caches versioned assets for one year. When a route needs a newer build, a clean tab can refresh once. Save any drafts before accepting a refresh prompt.
