---
"@envoyos/tide-server": patch
---

Retry a capture's parse after a deadlock, and keep the capture stored for its job's retry when the database can't be reached, instead of marking it failed.
