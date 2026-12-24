/**
 * The suggestion editor, downloaded on demand.
 * @stability unstable
 * @since 0.0.1
 */
import { deferred } from "./Deferred.tsx"

/**
 * The UI kit's suggestion editor, downloaded the first time one renders.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export const SuggestionEditor = deferred(() =>
  import("@envoyos/tide-ui/tide/suggestions/suggestion-editor").then((module) => module.SuggestionEditor)
)
