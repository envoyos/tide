---
"@envoyos/tide-web": patch
---

Keep the trial open when a check of its invitation can't reach the server. It says it is reconnecting and tries again. Only a refused session or invitation ends it, and an expired session now asks the tester to sign in again. It checks once a minute instead of every 10 seconds.
