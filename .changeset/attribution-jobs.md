---
"@envoyos/tide-server": patch
---

Adding or restoring an account now queues one parse job per earlier capture of it, committed with the account, instead of parsing them in a background fiber that a restart could lose.
