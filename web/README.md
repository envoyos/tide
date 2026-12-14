# Tide web app

Run `pnpm preview` at the repository root. Open the [sample workspace](http://localhost:4005/?preview=heavy) or [empty account](http://localhost:4005/?preview=newPerson). The preview saves changes in the current tab. Use `?preview=off` to leave it. Production builds exclude the preview.

## Sign in

Follow the [Tide setup guide](../README.md) and launch Tide from Home. The installed server serves both the UI and its API. Direct visits start the sign-in flow through `/auth/login`. [Startup](src/client.tsx) checks `/auth/session` before loading an owner's routes. The [API client](src/lib/api/client.ts) sends the session's CSRF token and Tide contract version. Display preferences are stored with the owner in Tide's database.

In Console, assign Tide's model roles for AI actions and connect Telegram for alerts. You can use Tide without either integration.

## Verify a change

1. Run `pnpm test web/test` from the repository root. Run `pnpm --filter @envoyos/tide-web build` to produce `dist/web` at the repository root.
2. Check the first action in the empty account. In the sample workspace, open a record from a list and reload the page. Verify Back returns to the list.
3. Repeat at phone width and with the keyboard. Use the [component catalog](../uikit/README.md) to isolate a control.
