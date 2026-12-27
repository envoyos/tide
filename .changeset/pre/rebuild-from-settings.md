---
"@envoyos/tide-server": minor
"@envoyos/tide-domain": minor
---

The owner can start a rebuild from captures, or its dry run, and a restore after a database reset through the API. Both run as jobs, one at a time per user, and report progress and results. Rebuilds read each slice by arrival instead of re-reading every selected capture id. Drift alerts name the rebuild.
