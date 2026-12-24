import { deferred } from "./Deferred.tsx"

export const SuggestionEditor = deferred(() =>
  import("@envoyos/tide-ui/tide/suggestions/suggestion-editor").then((module) => module.SuggestionEditor)
)
