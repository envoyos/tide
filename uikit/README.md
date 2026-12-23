# Tide UI catalog

Run `pnpm --filter @envoyos/tide-uikit dev` at the repository root. Browse the [local catalog](http://localhost:4006/) for live examples of [Tide components](../ui/README.md).

To add a page, create `src/pages/<section>/<slug>.tsx`. Export `meta` with type `PageMeta` and a default React component. Write `meta` as a literal: the registry reads it alone, through `?meta`, so each page loads only when opened. `meta.group` names a group in `GROUPS` in [registry.ts](src/registry.ts), which sets each group's section, icon and order. Add a new group there. Use the [documentation components](src/docs/kit.tsx) for examples and property tables.

## Examples with code

A preview that shows code renders an example module. Write the example as `src/examples/<page>/<Name>.tsx` with a default-exported component, then pass it to the preview:

```tsx
import basic from "../../examples/tooltip/Basic.tsx?example"

<Preview example={basic} />
```

The preview shows the module's own file as the snippet, so the code always matches what renders. [catalog-examples.ts](catalog-examples.ts) builds the import. An example may import only what web can, plus sample data from `src/docs/samples`. The build and `uikit/test/catalog-examples.test.ts` fail on any other import, such as a catalog helper from `src/docs`.

Run `pnpm --filter @envoyos/tide-uikit typecheck` before opening the new example.

## Build

`pnpm --filter @envoyos/tide-uikit build` writes the catalog to `dist/`. `build:artifact` writes `dist-artifact/` for hosting under a sub-path: it uses relative asset paths and routes on the hash. Section headings link through the router, and the page frame keeps a demo's own `#` links on the page. `preview:artifact` serves that build. The root `pnpm build` does not build the catalog, so run its build after changing `public/` or the Vite config.

The catalog makes no third-party requests. Sample portraits and photos are drawn in [pictures.ts](src/docs/samples/pictures.ts), test videos live in `public/media`, and the [Colors](src/pages/foundations/colors.tsx) page reads its values from the ui stylesheet.

## Document a product interaction

Start with a real state from the [web app](../web/README.md). Reduce it to the props and callbacks the component needs. For example, a draft preview can use a fixed post and a local selection instead of a signed-in session.

For a page in `src/pages/product`, use metadata like this alongside the default component.

```ts
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Draft preview",
  group: "Writing",
  lead: "Review a draft before copying it into the composer."
}
```

Check the example in both themes and with a long post. Verify that the page appears under its group and opens directly after a reload.
