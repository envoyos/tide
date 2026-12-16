import { deferred } from "./Deferred.tsx"

export const SuggestionEditor = deferred(async () =>
  (await import("@envoyos/tide-ui/tide/suggestions/suggestion-editor")).SuggestionEditor
)
