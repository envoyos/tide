---
"@envoyos/tide-server": patch
---

When the database is briefly unreachable, a request now gets a retryable `Unavailable` error instead of an internal error, so the web app keeps the last data and tries again.
