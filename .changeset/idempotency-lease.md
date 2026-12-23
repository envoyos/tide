---
"@envoyos/tide-server": patch
---

Free an Idempotency-Key after 10 minutes when its first request died without a reply, so a retry runs again instead of getting 409 for a day.
