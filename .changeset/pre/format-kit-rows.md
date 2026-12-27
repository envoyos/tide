---
"@envoyos/tide-ui": minor
---

`CycleRow`, `LinkGroup`, `AccountRelation`, `ProfileHeader`, `PostSightings` and the memory entry parts write their dates and times through `useFormat`. `CycleRow` no longer takes `timeZone`: wrap it in `FormatProvider`.
