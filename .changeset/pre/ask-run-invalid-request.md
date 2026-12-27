---
"@envoyos/tide-domain": minor
"@envoyos/tide-server": patch
"@envoyos/tide-web": patch
---

Refuse an Ask turn with the domain's `InvalidRequest` instead of effect's `BadRequest`: on `messages` without words or with too many, on `runId` while another turn runs.
