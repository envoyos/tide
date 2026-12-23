---
"@envoyos/tide-server": patch
---

A write sent with an idempotency key while the database is unreachable now gets a retryable `Unavailable` error, and a write that ran still returns its reply when its key can't be stored.
