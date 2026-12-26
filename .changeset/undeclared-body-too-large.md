---
"@envoyos/tide-domain": patch
"@envoyos/tide-server": patch
---

A request that doesn't declare its length is held to its route's size limit, not the server's 8 MiB, and answered 413 `PayloadTooLarge` past it, not 500. The trial's API declares `RateLimited` and `PayloadTooLarge` as the main one does.
