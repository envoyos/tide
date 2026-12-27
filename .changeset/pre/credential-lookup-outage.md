---
"@envoyos/tide-server": patch
---

A request signed in with a device token or session while the database is unreachable now gets a retryable `Unavailable` error instead of a 500, and a streaming response keeps running when its device can't be rechecked.
