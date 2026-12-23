# Tide components

Tide imports these React components as source. UI SDK provides control behavior. [index.css](src/styles/index.css) supplies the theme. Import each component through its package entry, such as `@envoyos/tide-ui/button`.

Follow [the web stylesheet](../web/src/styles.css) for the CSS import order and Tailwind source path. Import `fonts.css` beside `styles.css` in every page; a shadow root ignores it. Add `themeBoot()` from `@envoyos/tide-ui/lib/theme-boot` to the page's Vite plugins, so the stored theme paints before the first frame. Mount `HapticsProvider` and one `Toaster` (from `toaster.tsx`; `toast.tsx` holds only the queue) in the [root route](../web/src/routes/__root.tsx). Respect reduced motion when adding transitions.

Run `pnpm --filter @envoyos/tide-uikit dev` at the repository root to inspect the [catalog](../uikit/README.md). Run `pnpm --filter @envoyos/tide-ui test --project browser` for Chromium checks of the controls. A test that reads computed style imports `test/browser/kit.css`.

## Use a component

```tsx
import { Button } from "@envoyos/tide-ui/button"

export function SaveDraft({ saving }: { saving: boolean }) {
  return <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save draft"}</Button>
}
```

Place this control inside the form that owns the draft. Keep the request and error state with the form so the same button works in a page or a dialog.

## Check an integration

If a control responds to clicks but looks unstyled, compare the consuming app's Tailwind source paths and CSS imports with Tide's. If a dialog loses keyboard focus, reproduce it in the catalog with the same trigger and close action. Fix shared behavior here and keep product decisions in the web app.

## Keep the kit Tide's own

Tide keeps its own copy of the generic controls and does not import `@envoyos/ui`. Both kits build on UI SDK. Tide owns its density, radii and tokens. A behaviour fix in one kit does not reach the other, so compare the matching file in the platform's `packages/ui` when you fix a control here, and port what applies.

## Components no screen uses yet

These render only in the catalog, or only inside other components. Keep them: they are there for screens on the roadmap. Fix, test and document them like any other component. When a screen starts to use one, take it off this list.

- Generic: `accordion`, `aspect-ratio`, `autocomplete`, `breadcrumb`, `button-group`, `card`, `carousel`, `context-menu`, `date-picker`, `donut-chart`, `drawer`, `form`, `menubar`, `morph`, `navigation-menu`, `otp-input`, `pagination`, `password-input`, `radio-group`, `resizable`, `scroll-area`, `separator`, `sidebar`, `sidebar-menu`, `slider`, `timeline`, `toggle-group`, `toolbar` and `typography`. `calendar`, `hover-card`, `item`, `meter`, `progress` and `tooltip` are used only inside `tide/`.
- Product: `tide/home/brief-card`, `tide/home/session-header`, `tide/home/spend-meter`, `tide/growth/progress-ring`, `tide/activity/session-summary`, `tide/memory/evidence-chips`, `tide/people/waiting-row`, `tide/suggestions/countdown` and `AppIcon` in `tide/logo`.
