---
"@envoyos/tide-web": patch
"@envoyos/tide-ui": minor
---

Fix broken sentences and labels. The goal card says "Gain 1 follower a day to reach it". The audience heatmap reads "Best: Monday 21:00" on your clock. A post's pace reads "over 3 hours". Settings, Profile names the EnvoyOS account row, and Manage account no longer shows a sign-out icon. Table headers are sentence case, "Eng. rate" is "Engagement rate", and storage sizes share one style. `formatBytes` is gone from `tide/settings/usage-bar`: use `numbers.bytes` from `@envoyos/tide-ui/format`.
